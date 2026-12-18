import { describe, expect, it } from "vitest";
import { exportSheets, importSheets } from "@scfloworg/spreadsheet";
import { setupActions } from "./actions-helpers.js";

/**
 * A whole dataset of scflow:core leaves through `@scfloworg/spreadsheet` and comes back identical:
 * every entity type has a sheet, the entities that have no name are found by their `unique` group, and
 * nothing is written that the actions of the module would refuse.
 */

const SCHEMAS = ["scope_type", "scope", "actor_type", "item_type", "flow_type", "location", "actor", "item", "route_type", "route", "route_stop", "flow", "item_at_actor", "transformation_type", "transformation", "transformation_line", "conversion", "source", "demand", "note", "document_note"];

/** A network with every kind of entity, in two languages, with two plants that each have a line. */
async function network() {
  const ctx = await setupActions({ languages: ["fr", "en"] });
  const { run } = ctx;
  await run("scflow/create_scope_type", { name: { fr: "Marché", en: "Market" } });
  await run("scflow/create_scope", { type: "Market", name: { fr: "Usines", en: "Plants" } });
  await run("scflow/create_actor_type", { name: { fr: "Site", en: "Site" }, domains: ["physical", "information"] });
  await run("scflow/create_actor_type", { name: "Machine", domains: ["physical"] });
  await run("scflow/create_item_type", { name: { fr: "Pièce", en: "Part" }, domain: "physical" });
  await run("scflow/create_flow_type", { name: { fr: "Retour", en: "Return" }, domain: "physical", direction: "reverse" });
  await run("scflow/create_location", { name: "Lyon site", city: "Lyon", country_code: "FR" });
  await run("scflow/create_actor", { name: "Lyon", type: "Site", location: "Lyon site", description: { fr: "Usine de Lyon", en: "Lyon plant" }, tags: ["main"] });
  await run("scflow/create_actor", { name: "Paris", type: "Site" });
  await run("scflow/create_scope", { name: "Lyon lines", owner_actor: "Lyon" });
  await run("scflow/create_scope", { name: "Paris lines", owner_actor: "Paris" });
  // the sheets do not yet tell two actors of one name apart by the owner of their level: one `Line` here
  await run("scflow/create_actor", { name: "Line 1", type: "Machine", scope: "Lyon lines" });
  await run("scflow/create_actor", { name: "Line 2", type: "Machine", scope: "Paris lines" });
  await run("scflow/create_item", { name: "Bolt", type: "Part" });
  await run("scflow/create_item", { name: "Frame", type: "Part" });
  await run("scflow/hold_item", { actor: "Lyon", item: "Bolt" });
  await run("scflow/hold_item", { actor: "Paris", item: "Bolt" });
  const frame = await run("scflow/hold_item", { actor: "Lyon", item: "Frame" });
  await run("scflow/create_route_type", { name: { fr: "Route", en: "Road" }, domain: "physical" });
  await run("scflow/create_route", { name: "Shuttle", route_type: "Road", schedule: { fr: "Chaque lundi", en: "Every Monday" } });
  await run("scflow/add_route_stop", { route: "Shuttle", actor: "Lyon" });
  await run("scflow/add_route_stop", { route: "Shuttle", actor: "Paris", lead_time: "P1D" });
  const flow = await run("scflow/create_flow", { source: "Lyon", destination: "Paris", item: "Bolt" });
  await run("scflow/set_flow_route", { id: flow.id, route: "Shuttle" });
  await run("scflow/create_flow", { source: "Paris", destination: "Lyon", item: "Bolt", type: "Return" });
  await run("scflow/create_transformation_type", { name: "Assembly" });
  await run("scflow/create_transformation", { actor: "Lyon", type: "Assembly", name: "Assemble" });
  const held = (await ctx.query("item_at_actor")).find((h) => h.item === frame.item)!;
  await run("scflow/connect_transformation_line", { transformation: "Assemble", held_item: held.id, role: "produced" });
  await run("scflow/create_conversion", { actor: "Lyon", from_item: "Bolt", to_item: "Frame" });
  await run("scflow/add_source", { actor: "Lyon", item: "Bolt", description: "Contract A" });
  await run("scflow/add_source", { actor: "Lyon", item: "Bolt", description: "Contract B" });
  await run("scflow/add_demand", { actor: "Paris", item: "Bolt" });
  const lyon = (await ctx.query("actor")).find((a) => a.name === "Lyon")!;
  await run("scflow/add_note", { annotated: lyon.id, content: { fr: "Vérifier", en: "Check" } });
  await run("scflow/add_note", { annotated: flow.id, content: "Weekly" });
  await run("scflow/add_document_note", { title: { fr: "Contexte", en: "Context" }, content: "Two plants" });
  await run("scflow/add_document_note", { title: "Assumptions", content: "Weekly demand" });
  return ctx;
}

const counts = async (ctx: Awaited<ReturnType<typeof network>>) => Object.fromEntries(await Promise.all(SCHEMAS.map(async (s) => [s, (await ctx.query(s)).length])));

describe("the whole dataset of scflow:core through sheets", () => {
  it("has a sheet for every entity type, with no id in it", async () => {
    const ctx = await network();
    const { sheets, skipped } = await exportSheets(ctx.dataset as never);
    expect(sheets.map((s) => s.schema?.replace("scflow.", "")).sort()).toEqual([...SCHEMAS].sort());
    expect(skipped).toEqual([]);
    expect(JSON.stringify(sheets)).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-/);
    // a flow links two held items, each named by its actor and its item
    // a scope sheet gives the type of a lane by its name, and none for an interior
    const scopes = sheets.find((s) => s.name === "scope")!.rows;
    expect(scopes.find((r) => r["name (en)"] === "Plants")).toMatchObject({ type: "Marché" });
    expect(scopes.filter((r) => r.owner_actor).map((r) => r.type)).toEqual([null, null]);
    expect(sheets.find((s) => s.name === "flow")!.rows.map((r) => [r.from_held_item, r.to_held_item])).toEqual([
      ["Lyon | Bolt", "Paris | Bolt"],
      ["Paris | Bolt", "Lyon | Bolt"],
    ]);
  });

  it("rebuilds an empty dataset from its own sheets, and the export is the same", async () => {
    const ctx = await network();
    const exported = await exportSheets(ctx.dataset as never);
    const copy = await setupActions({ languages: ["fr", "en"] });
    const report = await importSheets(copy.dataset as never, exported.sheets);
    expect(report.rows.filter((r) => r.status === "refused")).toEqual([]);
    expect(report.ok).toBe(true);
    expect(await counts(copy)).toEqual(await counts(ctx));
    expect((await exportSheets(copy.dataset as never)).sheets).toEqual(exported.sheets);
  });

  it("imports its own sheets into itself without changing a thing", async () => {
    const ctx = await network();
    const before = await counts(ctx);
    const report = await importSheets(ctx.dataset as never, (await exportSheets(ctx.dataset as never)).sheets);
    expect(report.rows.filter((r) => r.status !== "unchanged")).toEqual([]);
    expect(await counts(ctx)).toEqual(before);
  });

  it("writes a row added to one sheet through the actions of the module, which check its rules", async () => {
    const ctx = await network();
    const { sheets } = await exportSheets(ctx.dataset as never);
    const flows = sheets.find((s) => s.name === "flow")!;
    await ctx.run("scflow/hold_item", { actor: "Paris", item: "Frame" });
    flows.rows.push({ ...flows.rows[0], from_held_item: "Lyon | Frame", to_held_item: "Paris | Frame", route: null }); // both ends hold Frame
    const report = await importSheets(ctx.dataset as never, [flows]);
    expect(report).toMatchObject({ ok: true, created: 1, unchanged: 2 });
    expect(await ctx.query("flow")).toHaveLength(3);

    flows.rows.push({ ...flows.rows[0], from_held_item: "Lyon | Frame", to_held_item: "Paris | Bolt", route: null }); // two held items of two items
    const refused = await importSheets(ctx.dataset as never, [flows]);
    expect(refused.ok).toBe(false);
    expect(refused.rows.at(-1)).toMatchObject({ status: "refused", code: "rule_violation" });
    expect(await ctx.query("flow")).toHaveLength(3);
  });
});
