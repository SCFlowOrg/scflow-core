import { describe, expect, it } from "vitest";
import { ACTIONS } from "../src/index.js";
import { setupActions } from "./actions-helpers.js";
import { localizedText, toLocalized } from "../src/actions/text.js";

async function setup() {
  return setupActions();
}

/** Resolves a reference to an actor or a scope through an action that takes `ref` targets, and gives its id. */
async function target(run: (id: string, params: Record<string, unknown>) => Promise<any>, schema: string, ref: string): Promise<string> {
  const result = await run("scflow/inspect_delete_impact", { targets: [{ schema, ref }] });
  return result.targets[0].id as string;
}

/** Actors whose names are unique, and two of them that each have an `Assembly` transformation. */
async function world() {
  const ctx = await setup();
  const { run } = ctx;
  await run("scflow/create_actor_type", { name: "Place", domains: ["physical"] });
  await run("scflow/create_transformation_type", { name: "Assembly" });
  const france = await run("scflow/create_actor", { name: "France", type: "Place" });
  const lyon = await run("scflow/create_actor", { name: "Lyon", type: "Place" });
  const paris = await run("scflow/create_actor", { name: "Paris", type: "Place" });
  const inLyon = await run("scflow/create_transformation", { holder: "Lyon", type: "Assembly", name: "Assemble" });
  const inParis = await run("scflow/create_transformation", { holder: "Paris", type: "Assembly", name: "Assemble" });
  return { ...ctx, france, lyon, paris, inLyon, inParis };
}

describe("references by name", () => {
  it("resolves an id, and a name that is unique", async () => {
    const { run, france, lyon } = await world();

    expect(await target(run, "actor", france.id)).toBe(france.id);
    expect(await target(run, "actor", "Lyon")).toBe(lyon.id);
    expect(lyon.reference).toBe("Lyon");
  });

  it("qualifies a transformation by its actor when two actors have one of that name", async () => {
    const { run, inLyon, inParis } = await world();

    expect(await target(run, "transformation", "Lyon / Assemble")).toBe(inLyon.id);
    expect(await target(run, "transformation", "Paris/Assemble")).toBe(inParis.id);
  });

  it("lists the full qualified names of the candidates when a name is ambiguous", async () => {
    const { run } = await world();

    const error = (await target(run, "transformation", "Assemble").catch((e: Error) => e)) as Error;
    expect(error.message).toMatch(/designates 2 instances/);
    for (const candidate of ["Lyon / Assemble", "Paris / Assemble"]) expect(error.message).toContain(`"${candidate}"`);
  });

  it("is refused in a parameter of an action, with the candidates, and writes nothing", async () => {
    const { run, query } = await world();

    await expect(run("scflow/delete_transformation", { id: "Assemble" })).rejects.toThrow(/"Lyon \/ Assemble", "Paris \/ Assemble"/);
    expect(await query("transformation")).toHaveLength(2);
  });

  it("accepts a localized name of a type in any language, and a plain string for it", async () => {
    const { run } = await setup();
    const type = await run("scflow/create_actor_type", { name: { en: "Factory", fr: "Usine" }, domains: ["physical"] });

    const byEnglish = await run("scflow/create_actor", { name: "Plant", type: "Factory" });
    const byFrench = await run("scflow/create_actor", { name: "Plant 2", type: "Usine" });

    expect(byEnglish.type).toBe(type.id);
    expect(byFrench.type).toBe(type.id);
    expect(await run("scflow/create_scope", { type: "Region", name: "Make" })).toMatchObject({ name: { en: "Make" } });
  });

  it("matches a name exactly, not as a substring or in another case", async () => {
    const { run } = await world();

    await expect(target(run, "actor", "Franc")).rejects.toThrow(/designates no instance/);
    await expect(target(run, "actor", "france")).rejects.toThrow(/designates no instance/);
  });

  it("prefers an id over a name that equals it", async () => {
    const { run, france } = await world();

    expect(await target(run, "actor", france.id)).toBe(france.id);
  });

  it("describes how to write a reference in the declaration of every reference parameter", async () => {
    const params = (id: string) => JSON.stringify(ACTIONS.find((action) => action.id === id)?.parameters);
    expect(params("scflow/delete_transformation")).toContain("as short as it stays unambiguous");
    expect(params("scflow/create_actor")).toContain("Give its name");
    expect(params("scflow/create_actor")).toContain("never give an id you were not given");
    expect(params("scflow/create_actor")).toContain("source language of the project");
    expect(params("scflow/delete_flow")).not.toContain("unambiguous");
  });
});

describe("toLocalized", () => {
  it("stores a plain string under en", () => {
    expect(toLocalized("Main warehouse")).toEqual({ en: "Main warehouse" });
  });

  it("stores a plain string under the language given", () => {
    expect(toLocalized("Entrepôt principal", "fr")).toEqual({ fr: "Entrepôt principal" });
  });

  it("keeps a localized map as it is", () => {
    expect(toLocalized({ en: "Warehouse", fr: "Entrepôt" })).toEqual({ en: "Warehouse", fr: "Entrepôt" });
  });

});

describe("localizedText", () => {
  it("writes a plain string in the source language of the dataset", async () => {
    const { mcl, locator } = await setupActions({ languages: ["fr", "en"] });
    const context = { ...mcl, locator } as never;
    expect(await localizedText(context, "Entrepôt")).toEqual({ fr: "Entrepôt" });
  });

  it("writes it under en when the dataset states no language", async () => {
    const { mcl, locator } = await setupActions();
    const context = { ...mcl, locator } as never;
    expect(await localizedText(context, "Warehouse")).toEqual({ en: "Warehouse" });
  });

  it("keeps a map as it is, whatever the languages", async () => {
    const { mcl, locator } = await setupActions({ languages: ["fr"] });
    const context = { ...mcl, locator } as never;
    expect(await localizedText(context, { en: "Warehouse", de: "Lager" })).toEqual({ en: "Warehouse", de: "Lager" });
  });

  it("is what an action does with a plain string", async () => {
    const { run } = await setupActions({ languages: ["fr", "en"] });
    const scope = await run("scflow/create_scope", { type: "Region", name: "Fabrication" });
    expect(scope.name).toEqual({ fr: "Fabrication" });
  });
});
