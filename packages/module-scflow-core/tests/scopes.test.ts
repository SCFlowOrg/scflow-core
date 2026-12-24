import { describe, expect, it } from "vitest";
import { setupActions as setup } from "./actions-helpers.js";

/** Scopes as a classification of actors, written through the actions. */
async function world() {
  const env = await setup();
  const { run } = env;
  await run("scflow/create_actor_type", { name: "Site" });
  await run("scflow/create_scope", { name: "East", type: "Region" });
  const lyon = await run("scflow/create_actor", { name: "Lyon", type: "Site", scope: "East" });
  return { ...env, lyon };
}

describe("scopes classify actors", () => {
  it("leaves an actor without a scope unless one is given", async () => {
    const { run, query } = await world();
    const paris = await run("scflow/create_actor", { name: "Paris", type: "Site" });
    expect((await query("actor", { id: paris.id }))[0].scope ?? null).toBeNull();
  });

  it("removes the scope of an actor with null", async () => {
    const { run, query, lyon } = await world();
    await run("scflow/update_actor", { id: "Lyon", scope: null });
    expect((await query("actor", { id: lyon.id }))[0].scope ?? null).toBeNull();
  });

  it("refuses two actors, or two scopes, with one name", async () => {
    const { run } = await world();
    await expect(run("scflow/create_actor", { name: "Lyon", type: "Site" })).rejects.toMatchObject({ details: { rule: "name_scope" } });
    await expect(run("scflow/create_scope", { name: "East", type: "Region" })).rejects.toMatchObject({ details: { rule: "name_scope" } });
  });

  it("accepts a flow between actors of any scopes", async () => {
    const { run, query } = await world();
    await run("scflow/create_scope", { name: "West", type: "Region" });
    await run("scflow/create_actor", { name: "Brest", type: "Site", scope: "West" });
    await run("scflow/create_item_type", { name: "Part", domain: "physical" });
    await run("scflow/create_item", { name: "Bolt", type: "Part" });
    await run("scflow/create_flow", { source: "Lyon", destination: "Brest", item: "Bolt" });
    expect(await query("flow")).toHaveLength(1);
  });

  it("keeps the actors of a deleted scope, without a scope", async () => {
    const { run, query, lyon } = await world();
    await run("scflow/delete_scope", { id: "East" });
    expect(await query("scope")).toHaveLength(0);
    expect((await query("actor", { id: lyon.id }))[0].scope ?? null).toBeNull();
  });

  it("asks for cascade to delete a scope type in use, and keeps the actors", async () => {
    const { run, query } = await world();
    await expect(run("scflow/delete_scope_type", { id: "Region" })).rejects.toMatchObject({ code: "constraint_violation" });
    const impact = await run("scflow/inspect_delete_impact", { targets: [{ schema: "scope_type", ref: "Region" }] });
    expect(impact.cascaded.scopes.map((scope: any) => scope.label)).toEqual(["East"]);
    expect(impact.cascaded.actors).toEqual([]);
    await run("scflow/delete_scope_type", { id: "Region", cascade: true });
    expect(await query("scope")).toHaveLength(0);
    expect(await query("actor")).toHaveLength(1);
  });
});
