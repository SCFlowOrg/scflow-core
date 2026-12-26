import { load } from "js-yaml";
import { createEnvironment } from "@scfloworg/environment";
import { createJsPersistenceInterface } from "@scfloworg/format-js";
import { defineModule } from "@scfloworg/module";
import { describe, expect, it } from "vitest";
import { exportSheets, importSheets } from "../src/index.js";

/** Two schemas that share the names of the abstract schema they extend, and a relation to it. */
const fleetYaml = `
name: acme:fleet
namespace: fleet
version: 1.0.0
mcl: ^1.0
title: Fleet
schemas:
  - name: place
    abstract: true
    is_root: true
    name_scope: []
    properties:
      - name: name
        type: string
  - name: depot
    extends: place
    is_root: true
    name_scope: []
  - name: truck
    extends: place
    is_root: true
    name_scope: []
  - name: stock
    is_root: true
    unique:
      - name: stock_unique
        properties: [at, item]
    properties:
      - name: at
        type: place
        mandatory: true
      - name: item
        type: string
        mandatory: true
`;

async function setup() {
  const env = createEnvironment({ formats: [createJsPersistenceInterface()] });
  env.modules.install(defineModule(load(fleetYaml) as Record<string, unknown>, {}));
  const dataset = await env.datasets.create({ locator: "js:fleet", modules: ["acme:fleet"], languages: ["en"] });
  await dataset.run("fleet/create_depot", { name: "Lyon" });
  await dataset.run("fleet/create_truck", { name: "Shuttle" });
  await dataset.run("fleet/create_stock", { at: "Lyon", item: "Bolt" });
  await dataset.run("fleet/create_stock", { at: "Shuttle", item: "Nut" });
  return dataset;
}

describe("a relation to schemas that share their names", () => {
  it("writes the name alone, without the schema", async () => {
    const dataset = await setup();

    const sheet = (await exportSheets(dataset)).sheets.find((s) => s.name === "stock")!;

    expect(sheet.rows.map((row) => row.at).sort()).toEqual(["Lyon", "Shuttle"]);
  });

  it("imports the name alone, and still accepts it prefixed with its schema", async () => {
    const dataset = await setup();
    const rows = [
      { at: "Lyon", item: "Bolt" },
      { at: "truck: Shuttle", item: "Nut" },
    ];

    const report = await importSheets(dataset, [{ name: "stock", columns: ["at", "item"], rows }]);

    expect(report).toMatchObject({ ok: true });
    const sheet = (await exportSheets(dataset)).sheets.find((s) => s.name === "stock")!;
    expect(sheet.rows).toHaveLength(2);
  });
});
