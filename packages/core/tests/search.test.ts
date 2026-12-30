import { describe, expect, it } from "vitest";
import { ModelError } from "../src/errors.js";
import { readModuleManifest } from "../src/modules.js";
import { createApiSession, createUpgradeLocator, registerPersistentFormat, runCommand, setLocalModule, upgradeDataset } from "../src/testing.js";
import type { TransientObject } from "../src/types.js";
import { fakeFormat } from "./mapTestSupport.js";

/** `ApiSession.searchText`, typescript-reference-implementation.md#text-search. */

const SCHEMAS: TransientObject[] = [
  { name: "step", embedded: true, properties: [{ name: "label", type: "string" }] },
  {
    name: "site",
    properties: [
      { name: "name", type: "localized_string" },
      { name: "tags", type: "string", is_array: true },
      { name: "opened", type: "date" },
      { name: "kind", type: "string", enum: ["delayed", "open"], default_value: "open" },
      { name: "step", type: "step" },
    ],
  },
  { name: "warehouse", extends: "site", properties: [] },
  {
    name: "note",
    properties: [
      { name: "annotated", type: "site", owner: true, mandatory: true },
      { name: "content", type: "localized_markdown" },
    ],
  },
];

async function setup() {
  const impl = fakeFormat();
  registerPersistentFormat(impl);
  await impl.createDataset("d1", "Test");
  const locator = `${impl.name}:d1`;
  const upgrade = await createUpgradeLocator(locator);
  await runCommand(upgrade, { kind: "create", schema: "schema", input: SCHEMAS });
  await upgradeDataset(locator, upgrade);
  const create = async (schema: string, input: TransientObject) => ((await runCommand(locator, { kind: "create", schema, input: [input] })).after as TransientObject[])[0].id as string;
  const lyon = await create("site", { name: { en: "Lyon plant", fr: "Usine de Lyon" }, tags: ["critique"], opened: "2026-01-01", kind: "delayed", step: { label: "Assemblage" } });
  const paris = await create("warehouse", { name: { en: "Paris" } });
  const note = await create("note", { annotated: lyon, content: { fr: "Le DÉLAI est de 3 jours.", en: "Lead time: 3 days." } });
  const other = await create("note", { annotated: paris, content: { fr: "Delai inconnu." } });
  const session = createApiSession();
  return { locator, session, ids: { lyon, paris, note, other } };
}

async function code(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (err) {
    expect(err).toBeInstanceOf(ModelError);
    return (err as ModelError).code;
  }
}

describe("searchText", () => {
  it("ignores case and diacritics, and gives the owner and the original text", async () => {
    const { session, locator, ids } = await setup();
    const result = await session.searchText(locator, { pattern: "délai" });
    expect(result.total).toBe(2);
    expect(result.remaining).toBe(0);
    expect(result.hits.find((h) => h.id === ids.note)).toEqual({ schema: "note", id: ids.note, property: "content", language: "fr", excerpt: "Le DÉLAI est de 3 jours.", owner: { schema: "site", id: ids.lyon } });
    expect(result.hits.find((h) => h.id === ids.other)?.owner).toEqual({ schema: "warehouse", id: ids.paris });
  });

  it("takes a regular expression, or a plain text when literal", async () => {
    const { session, locator } = await setup();
    expect((await session.searchText(locator, { pattern: "d[ée]lai|lead time" })).total).toBe(3);
    expect((await session.searchText(locator, { pattern: "d[ée]lai|lead time", literal: true })).total).toBe(0);
    expect((await session.searchText(locator, { pattern: "3 days.", literal: true })).total).toBe(1);
  });

  it("searches arrays and embedded objects, but not dates nor enums", async () => {
    const { session, locator, ids } = await setup();
    expect((await session.searchText(locator, { pattern: "critique" })).hits).toMatchObject([{ id: ids.lyon, property: "tags" }]);
    expect((await session.searchText(locator, { pattern: "assemblage" })).hits).toMatchObject([{ id: ids.lyon, property: "step.label" }]);
    expect((await session.searchText(locator, { pattern: "2026" })).total).toBe(0);
    expect((await session.searchText(locator, { pattern: "delayed" })).total).toBe(0);
  });

  it("searches the values of a facet on its target", async () => {
    const { session, locator } = await setup();
    await setLocalModule(locator, readModuleManifest("name: local:extra\nnamespace: extra\nversion: 1.0.0\nmcl: ^1.0\nschemas:\n  - name: asset\n    properties:\n      - name: code\n        type: string\n  - name: asset_remark\n    facet_of: asset\n    properties:\n      - name: remark\n        type: string\n"));
    await runCommand(locator, { kind: "create", schema: "extra.asset", input: [{ code: "A1", extra: { remark: "Fragile" } }] });
    expect((await session.searchText(locator, { pattern: "fragile" })).hits).toMatchObject([{ schema: "extra.asset", property: "extra.remark" }]);
  });

  it("restricts to schemas with their descendants, and within instances with what they own", async () => {
    const { session, locator, ids } = await setup();
    expect((await session.searchText(locator, { pattern: "paris|lyon", schemas: ["site"] })).hits.map((h) => h.schema).sort()).toEqual(["site", "site", "warehouse"]);
    expect((await session.searchText(locator, { pattern: "delai|lyon", within: [ids.lyon] })).hits.map((h) => h.id).sort()).toEqual([ids.lyon, ids.lyon, ids.note].sort());
  });

  it("pages the hits", async () => {
    const { session, locator } = await setup();
    const all = await session.searchText(locator, { pattern: "a" });
    const page = await session.searchText(locator, { pattern: "a", limit: 2, offset: 1 });
    expect(page.hits).toEqual(all.hits.slice(1, 3));
    expect(page.total).toBe(all.total);
    expect(page.remaining).toBe(all.total - 3);
  });

  it("cuts a long text around the match", async () => {
    const { session, locator, ids } = await setup();
    await runCommand(locator, { kind: "update", schema: "note", filters: { id: ids.other }, input: { content: { fr: `${"x".repeat(300)} délai ${"y".repeat(300)}` } } });
    const [hit] = (await session.searchText(locator, { pattern: "delai", within: [ids.other] })).hits;
    expect(hit.excerpt.startsWith("…")).toBe(true);
    expect(hit.excerpt.endsWith("…")).toBe(true);
    expect(hit.excerpt).toContain(" délai ");
    expect(hit.excerpt.length).toBeLessThan(150);
  });

  it("refuses a bad pattern, an unknown schema and a missing dataset", async () => {
    const { session, locator } = await setup();
    expect(await code(session.searchText(locator, { pattern: "" }))).toBe("invalid_pattern");
    expect(await code(session.searchText(locator, { pattern: "(" }))).toBe("invalid_pattern");
    expect(await code(session.searchText(locator, { pattern: "a".repeat(201) }))).toBe("invalid_pattern");
    expect(await code(session.searchText(locator, { pattern: "a", schemas: ["nope"] }))).toBe("unknown_schema");
    expect(await code(session.searchText(locator.replace("d1", "d2"), { pattern: "a" }))).toBe("dataset_not_found");
  });
});
