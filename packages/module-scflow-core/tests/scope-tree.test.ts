import { describe, expect, it } from "vitest";
import { setupActions as setup } from "./actions-helpers.js";

/** The tree of scopes, written through the actions: the global scope, lanes and interiors. */
async function plant() {
  const world = await setup();
  const { run } = world;
  await run("scflow/create_actor_type", { name: "Site" });
  const lyon = await run("scflow/create_actor", { name: "Lyon", type: "Site" });
  return { ...world, lyon };
}

describe("the tree of scopes", () => {
  it("has a global scope from the creation of the dataset, and puts an actor with no scope in it", async () => {
    const { query, lyon } = await plant();
    const [global] = await query("global_scope");
    expect(global).toMatchObject({ name: { en: "Global" }, level: global.id });
    expect(lyon.scope ?? (await query("actor", { id: lyon.id }))[0].scope).toBe(global.id);
  });

  it("creates a lane of the global scope by default, a lane of a scope, and the interior of an actor", async () => {
    const { run, query, lyon } = await plant();
    const [global] = await query("global_scope");
    const sourcing = await run("scflow/create_scope", { type: "Region", name: "Sourcing" });
    expect(sourcing).toMatchObject({ parent_scope: global.id });
    const east = await run("scflow/create_scope", { type: "Region", name: "East", parent_scope: "Sourcing" });
    expect(east).toMatchObject({ parent_scope: sourcing.id });
    const interior = await run("scflow/create_scope", { name: "Lines", owner_actor: "Lyon" });
    expect(interior).toMatchObject({ owner_actor: lyon.id });
    expect(interior.parent_scope).toBeUndefined();
  });

  it("refuses a scope that is a lane and an interior, and a second interior of one actor", async () => {
    const { run } = await plant();
    await run("scflow/create_scope", { type: "Region", name: "Sourcing" });
    await expect(run("scflow/create_scope", { name: "Both", parent_scope: "Sourcing", owner_actor: "Lyon" })).rejects.toThrow(/never both/);
    await run("scflow/create_scope", { name: "Lines", owner_actor: "Lyon" });
    await expect(run("scflow/create_scope", { name: "More", owner_actor: "Lyon" })).rejects.toMatchObject({ details: { rule: "interior_unique" } });
  });

  it("names an actor in the level of its scope, and qualifies it by the owner of the interior", async () => {
    const { run, lyon } = await plant();
    await run("scflow/create_scope", { name: "Lines", owner_actor: "Lyon" });
    await run("scflow/create_scope", { type: "Region", name: "Cell", parent_scope: "Lines" });
    await run("scflow/create_actor", { name: "Line 1", type: "Site", scope: "Lines" });
    await expect(run("scflow/create_actor", { name: "Line 1", type: "Site", scope: "Cell" })).rejects.toMatchObject({ details: { rule: "name_scope" } });
    const second = await run("scflow/create_actor", { name: "Line 2", type: "Site", scope: "Cell" });
    expect(second.reference).toBe("Line 2");
    expect(lyon.reference).toBe("Lyon");
  });

  it("never deletes the global scope", async () => {
    const { run, query } = await plant();
    const [global] = await query("global_scope");
    await expect(run("scflow/delete_scope", { id: global.id, cascade: true })).rejects.toThrow(/never deleted/);
    expect(await query("global_scope")).toHaveLength(1);
  });

  it("asks for cascade to delete a scope or an actor that owns an interior, and removes what hangs on it", async () => {
    const { run, query } = await plant();
    await run("scflow/create_scope", { name: "Lines", owner_actor: "Lyon" });
    await run("scflow/create_actor", { name: "Line 1", type: "Site", scope: "Lines" });
    await run("scflow/create_item_type", { name: "Part", domain: "physical" });
    await run("scflow/create_item", { name: "Bolt", type: "Part" });
    await run("scflow/create_flow", { source: "Lyon", destination: "Line 1", item: "Bolt" });

    await expect(run("scflow/delete_actor", { id: "Lyon" })).rejects.toMatchObject({ code: "constraint_violation" });
    expect(await query("actor")).toHaveLength(2);

    const impact = await run("scflow/inspect_delete_impact", { targets: [{ schema: "actor", ref: "Lyon" }] });
    expect(impact.cascaded.scopes.map((scope: any) => scope.label)).toEqual(["Lines"]);
    expect(impact.cascaded.actors).toEqual([expect.objectContaining({ label: "Line 1", isInside: true })]);
    expect(impact.counts.flows).toBe(1);

    await run("scflow/delete_actor", { id: "Lyon", cascade: true });
    expect(await query("actor")).toHaveLength(0);
    expect(await query("flow")).toHaveLength(0);
    expect(await query("scope")).toHaveLength(1);
  });
});
