import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";
import { beforeAll, describe, expect, it } from "vitest";
import type { TransientObject } from "@scfloworg/core";
import { createEnvironment } from "@scfloworg/environment";
import { createJsPersistenceInterface } from "@scfloworg/format-js";
import { defineModule } from "@scfloworg/module";
import { buildModule } from "@scfloworg/module/build";
import { ACTION_BODIES } from "../src/actions/index.js";
import { docTexts, SKILL_TEXTS } from "./moduleTexts.js";

/**
 * The acceptance of phase C of `SCFlowOrg/scflow-core#3`, with no application:
 * `scflow:core` works through actions, a broken rule is refused at prepare, and
 * a dataset upgrades through a migration.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

type Manifest = Record<string, any>;

const current = (): Manifest => load(readFileSync(join(root, "module.yaml"), "utf8")) as Manifest;

/** An environment holding one version of the module, with the action bodies of the package. */
function environmentWith(manifest: Manifest) {
  const env = createEnvironment({ formats: [createJsPersistenceInterface()] });
  env.modules.install(
    defineModule(manifest as never, {
      actions: ACTION_BODIES,
      skills: SKILL_TEXTS,
  docs: docTexts(),
    }),
  );
  return env;
}

/** The manifest of a next version of the module, which renames `timezone` of a location through a declared migration. */
function nextVersion(): Manifest {
  const manifest = current();
  const location = manifest.schemas.find((schema: Manifest) => schema.name === "location");
  location.properties.find((property: Manifest) => property.name === "timezone").name = "time_zone";
  return {
    ...manifest,
    version: "4.0.0",
    migrations: [{ to: "4.0.0", rename_property: { schema: "location", from: "timezone", to: "time_zone" } }],
  };
}

/** The manifest of the version before the rules were declared. */
function withoutRules(): Manifest {
  const manifest = current();
  for (const schema of manifest.schemas as Manifest[]) {
    delete schema.checks;
    delete schema.unique;
  }
  return { ...manifest, version: "1.0.0" };
}

describe("phase C", () => {
  beforeAll(async () => {
    await buildModule(root);
  }, 60000);

  it("works through the actions of scflow:core, loaded from its bundle", async () => {
    const env = createEnvironment({ formats: [createJsPersistenceInterface()] });
    await env.modules.load(root);
    const dataset = await env.datasets.create({ locator: "js:acceptance", modules: ["scflow:core"] });

    await dataset.run("scflow/create_scope_type", { name: "Region" });
    await dataset.run("scflow/create_scope", { type: "Region", name: "Make" });
    await dataset.run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
    await dataset.run("scflow/create_item_type", { name: "Part", domain: "physical" });
    await dataset.run("scflow/create_transformation_type", { name: "Assembly" });
    const plant = await dataset.run("scflow/create_actor", { name: "Plant", type: "Site", scope: "Make" });
    await dataset.run("scflow/create_actor", { name: "Depot", type: "Site", scope: "Make" });
    await dataset.run("scflow/create_item", { name: "Bolt", type: "Part" });
    await dataset.run("scflow/create_item", { name: "Frame", type: "Part" });
    const flow = await dataset.run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt" });
    const process = await dataset.run("scflow/define_process", {
      actor: "Plant",
      transformation_type: "Assembly",
      name: "Assemble",
      consumed_items: ["Bolt"],
      produced_items: ["Frame"],
    });

    expect(plant.result).toMatchObject({ scope: expect.any(String) });
    expect(flow).toMatchObject({ changed: true });
    expect(process.result).toMatchObject({ transformation: { name: "Assemble" }, lines: [{ role: "consumed" }, { role: "produced" }] });
    expect((await dataset.query({ query: "scflow.item_at_actor" })).after).toHaveLength(3);
  });

  it("refuses a broken rule at prepare, and the whole action changes nothing", async () => {
    const env = environmentWith(current());
    const dataset = await env.datasets.create({ locator: "js:refused", modules: ["scflow:core"] });
    await dataset.run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
    await dataset.run("scflow/create_item_type", { name: "Part", domain: "physical" });
    await dataset.run("scflow/create_item_type", { name: "Money", domain: "financial" });
    await dataset.run("scflow/create_actor", { name: "Plant", type: "Site" });
    await dataset.run("scflow/create_actor", { name: "Depot", type: "Site" });
    await dataset.run("scflow/create_item", { name: "Euro", type: "Money" });

    // The body writes the holdings and the flow: the breach is found only when the transaction prepares.
    await expect(
      dataset.run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Euro" }),
    ).rejects.toMatchObject({ code: "rule_violation", details: { schema: "scflow.item_at_actor" } });
    expect((await dataset.query({ query: "scflow.flow" })).after).toHaveLength(0);
    expect((await dataset.query({ query: "scflow.item_at_actor" })).after).toHaveLength(0);
  });

  it("upgrades a dataset through a migration when it is opened", async () => {
    const env = environmentWith(current());
    const dataset = await env.datasets.create({ locator: "js:upgraded", modules: ["scflow:core"] });
    await dataset.run("scflow/create_location", { name: "Lyon", timezone: "Europe/Paris" });
    const dump = await dataset.dump("json");

    const reopened = await environmentWith(nextVersion()).datasets.restore("js:upgraded", dump, "json");

    expect(reopened.upgrades).toMatchObject([{ module: "scflow:core", to: "4.0.0" }]);
    expect(reopened.modules).toMatchObject([{ module: "scflow:core", version: "4.0.0", state: "current" }]);
    const [location] = (await reopened.query({ query: "scflow.location" })).after as TransientObject[];
    expect(location).toMatchObject({ time_zone: "Europe/Paris" });
    expect(location).not.toHaveProperty("timezone");
  });

  it("upgrades a valid dataset to the version with the rules, actors without a scope included", async () => {
    const env = environmentWith(withoutRules());
    const dataset = await env.datasets.create({ locator: "js:valid", modules: ["scflow:core"] });
    await dataset.run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
    await dataset.run("scflow/create_actor", { name: "Plant", type: "Site" });

    const reopened = await environmentWith(current()).datasets.restore("js:valid", await dataset.dump("json"), "json");

    expect(reopened.modules).toMatchObject([{ module: "scflow:core", state: "current" }]);
    expect((await reopened.query({ query: "scflow.actor" })).after).toHaveLength(1);
  });

  it("refuses the upgrade of a dataset that breaks a rule, and lists the instance at fault", async () => {
    const env = environmentWith(withoutRules());
    const dataset = await env.datasets.create({ locator: "js:broken", modules: ["scflow:core"] });
    await dataset.run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
    await dataset.run("scflow/create_item_type", { name: "Part", domain: "physical" });
    await dataset.run("scflow/create_item", { name: "Bolt", type: "Part" });
    await dataset.run("scflow/create_actor", { name: "Plant", type: "Site" });
    await dataset.run("scflow/create_actor", { name: "Supplier", type: "Site" });
    await dataset.run("scflow/create_scope", { name: "Lines", owner_actor: "Plant" });
    await dataset.run("scflow/create_actor", { name: "Line", type: "Site", scope: "Lines" });
    // the supplier is in the global level and the line in the interior of the plant: the rule would refuse this flow
    const flow = await dataset.run("scflow/create_flow", { source: "Supplier", destination: "Line", item: "Bolt" });
    const id = (flow.result as TransientObject).id;

    await expect(
      environmentWith(current()).datasets.restore("js:broken", await dataset.dump("json"), "json"),
    ).rejects.toMatchObject({
      code: "rule_violation",
      details: { violations: [{ rule: "flow_stays_in_level", schema: "scflow.flow", key: id }] },
    });
  });
});
