import { describe, expect, it } from "vitest";
import { ACTIONS } from "../src/index.js";
import { setupActions as setup } from "./actions-helpers.js";

describe("ACTIONS", () => {
  it("declares the lot 1 actions with scoped unique ids and object parameters", async () => {
    const ids = ACTIONS.map((action) => action.id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const id of [
      "scflow/create_scope",
      "scflow/create_scope_type",
      "scflow/delete_scope_type",
      "scflow/create_actor_type",
      "scflow/create_actor",
      "scflow/update_actor",
      "scflow/delete_actor",
      "scflow/delete_actor_type",
      "scflow/update_scope",
      "scflow/delete_scope",
    ]) {
      expect(ids).toContain(id);
    }
    for (const action of ACTIONS) {
      expect(action.id).toMatch(/^scflow\/[a-z_]+$/);
      expect(action.title.length).toBeGreaterThan(0);
      expect(action.description.length).toBeGreaterThan(0);
      expect(action.parameters.type).toBe("object");
      for (const required of action.parameters.required ?? []) {
        expect(Object.keys(action.parameters.properties)).toContain(required);
      }
    }
  });
});

/** The scopes that a test made, the global scope left out. */
const lanesOf = (scopes: Record<string, any>[]) => scopes.filter((scope) => scope.name?.en !== "Global");

/** Holds the item at each of two actors and links the two held items. */
async function flowBetweenActors(ctx: Awaited<ReturnType<typeof setup>>, source: string, destination: string, item: string) {
  const held = async (actor: string) => ctx.create("item_at_actor", { actor, item });
  return ctx.create("flow", { from_held_item: await held(source), to_held_item: await held(destination) });
}

describe("scflow/create_scope", () => {
  it("creates a scope from a plain name as a lane of the global scope, and returns it", async () => {
    const { run, query } = await setup();
    const [global] = await query("global_scope");

    const scope = await run("scflow/create_scope", { type: "Region", name: "Make", description: "Production lane" });

    expect(scope).toMatchObject({ name: { en: "Make" }, parent_scope: global.id });
    const stored = lanesOf(await query("scope"));
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ id: scope.id, description: { en: "Production lane" } });
  });

  it("keeps a localized name", async () => {
    const { run } = await setup();

    const scope = await run("scflow/create_scope", { type: "Region", name: { en: "Make", fr: "Fabriquer" } });

    expect(scope.name).toEqual({ en: "Make", fr: "Fabriquer" });
  });

  it("makes a lane of a scope given by name, or the interior of an actor, never both", async () => {
    const { run, create } = await setup();
    await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    const plant = await run("scflow/create_actor", { name: "Plant", type: "Site" });
    const make = await run("scflow/create_scope", { type: "Region", name: "Make" });

    expect(await run("scflow/create_scope", { type: "Region", name: "East", parent_scope: "Make" })).toMatchObject({ parent_scope: make.id });
    expect(await run("scflow/create_scope", { name: "Lines", owner_actor: "Plant" })).toMatchObject({ owner_actor: plant.id });
    await expect(run("scflow/create_scope", { name: "Odd", parent_scope: "Make", owner_actor: "Plant" })).rejects.toThrow(/never both/);
    await expect(run("scflow/create_scope", { type: "Region", name: "Odd", parent_scope: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
  });

  it("refuses a missing name and writes nothing", async () => {
    const { run, query } = await setup();

    await expect(run("scflow/create_scope", {})).rejects.toThrow(/name/);

    expect(lanesOf(await query("scope"))).toHaveLength(0);
  });
});

describe("scflow/create_actor_type", () => {
  it("defaults the domains to physical", async () => {
    const { run } = await setup();

    const type = await run("scflow/create_actor_type", { name: "Warehouse" });

    expect(type).toMatchObject({ name: { en: "Warehouse" }, domains: ["physical"] });
  });

  it("takes the given domains, and no default scope", async () => {
    const { run } = await setup();

    const type = await run("scflow/create_actor_type", { name: "Carrier", domains: ["physical", "information"] });

    expect(type.domains).toEqual(expect.arrayContaining(["physical", "information"]));
    await expect(run("scflow/create_actor_type", { name: "Odd", default_scope: "Make" })).rejects.toThrow(/additional properties/);
  });

  it("refuses an unknown domain and writes nothing", async () => {
    const { run, query } = await setup();

    await expect(run("scflow/create_actor_type", { name: "Odd", domains: ["magic"] })).rejects.toThrow(/domains/);

    expect(await query("actor_type")).toHaveLength(0);
  });

  it("refuses an empty list of domains", async () => {
    const { run } = await setup();

    await expect(run("scflow/create_actor_type", { name: "Odd", domains: [] })).rejects.toThrow(/domains/);
  });
});

describe("scflow/create_actor", () => {
  it("creates an actor whose type is given by name", async () => {
    const { run, create } = await setup();
    const type = await create("actor_type", { name: { en: "Warehouse" }, domains: ["physical"] });

    const actor = await run("scflow/create_actor", { name: "Main warehouse", type: "Warehouse" });

    expect(actor).toMatchObject({ name: "Main warehouse", type });
    expect(typeof actor.id).toBe("string");
  });

  it("puts an actor with no scope in the global scope, and accepts a scope given by name", async () => {
    const { run, create, query } = await setup();
    const [global] = await query("global_scope");
    const make = await create("scope", { name: { en: "Make" } });
    await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });

    const inherited = await run("scflow/create_actor", { name: "A", type: "Site" });
    const explicit = await run("scflow/create_actor", { name: "B", type: "Site", scope: "Make" });

    expect(inherited.scope).toBe(global.id);
    expect(explicit.scope).toBe(make);
  });

  it("puts an actor in the interior of another, and sets the description and the tags", async () => {
    const { run, create, query } = await setup();
    await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    await run("scflow/create_actor", { name: "Campus", type: "Site" });
    const interior = await run("scflow/create_scope", { name: "Inside", owner_actor: "Campus" });

    const child = await run("scflow/create_actor", {
      name: "Dock",
      type: "Site",
      scope: "Inside",
      description: "Loading dock",
      tags: ["north", "dock"],
    });

    expect(child.scope).toBe(interior.id);
    const stored = (await query("actor", { id: child.id }))[0];
    expect(stored.description).toEqual({ en: "Loading dock" });
    expect(stored.tags).toEqual(["north", "dock"]);
  });

  it("places the actor at a location given by name, and at none by default", async () => {
    const { run, create, query } = await setup();
    await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    const havre = await create("location", { name: "Le Havre" });

    const placed = await run("scflow/create_actor", { name: "Terminal", type: "Site", location: "Le Havre" });
    const bare = await run("scflow/create_actor", { name: "Depot", type: "Site" });

    expect(placed.location).toBe(havre);
    expect(bare).not.toHaveProperty("location");
    expect((await query("actor", { id: placed.id }))[0].location).toBe(havre);
  });

  it("lets several actors share a location", async () => {
    const { run, create, query } = await setup();
    await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    const havre = await create("location", { name: "Le Havre" });

    const a = await run("scflow/create_actor", { name: "A", type: "Site", location: havre });
    const b = await run("scflow/create_actor", { name: "B", type: "Site", location: "Le Havre" });

    expect((await query("location", { id: havre }))[0].actors.sort()).toEqual([a.id, b.id].sort());
  });

  it("refuses an unknown type, scope or location, and a parent actor, and writes nothing", async () => {
    const { run, create, query } = await setup();
    await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });

    await expect(run("scflow/create_actor", { name: "X", type: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/create_actor", { name: "X", type: "Site", scope: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/create_actor", { name: "X", type: "Site", location: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/create_actor", { name: "X", type: "Site", parent_actor: "Plant" })).rejects.toThrow(/additional properties/);

    expect(await query("actor")).toHaveLength(0);
  });

  it("refuses a missing name or type", async () => {
    const { run } = await setup();

    await expect(run("scflow/create_actor", { type: "Site" })).rejects.toThrow(/name/);
    await expect(run("scflow/create_actor", { name: "X" })).rejects.toThrow(/type/);
  });
});

describe("scflow/update_actor", () => {
  async function withActors() {
    const ctx = await setup();
    await ctx.create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    await ctx.create("scope", { name: { en: "Make" } });
    const campus = await ctx.run("scflow/create_actor", { name: "Campus", type: "Site" });
    const dock = await ctx.run("scflow/create_actor", { name: "Dock", type: "Site", scope: "Make" });
    return { ...ctx, campus, dock };
  }

  it("renames an actor given by name", async () => {
    const { run, query, dock } = await withActors();

    const updated = await run("scflow/update_actor", { id: "Dock", name: "Loading dock" });

    expect(updated.name).toBe("Loading dock");
    expect(updated.reference).toBe("Loading dock");
    expect((await query("actor", { id: dock.id }))[0].name).toBe("Loading dock");
  });

  it("changes the type of an actor given by name, and refuses an unknown type", async () => {
    const { run, create, query, dock } = await withActors();
    const warehouse = await create("actor_type", { name: { en: "Warehouse" }, domains: ["physical"] });

    const updated = await run("scflow/update_actor", { id: "Dock", type: "Warehouse" });

    expect(updated.type).toBe(warehouse);
    expect((await query("actor", { id: dock.id }))[0].type).toBe(warehouse);
    await expect(run("scflow/update_actor", { id: "Dock", type: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
    expect((await query("actor", { id: dock.id }))[0].type).toBe(warehouse);
  });

  it("changes the description and the tags", async () => {
    const { run, query, dock } = await withActors();

    await run("scflow/update_actor", { id: dock.id, description: "Where trucks load", tags: ["a", "b"] });

    const stored = (await query("actor", { id: dock.id }))[0];
    expect(stored.description).toEqual({ en: "Where trucks load" });
    expect(stored.tags).toEqual(["a", "b"]);
  });

  it("refuses to detach the scope with null, since an actor is always in one", async () => {
    const { run, query, dock } = await withActors();

    await expect(run("scflow/update_actor", { id: "Dock", scope: null })).rejects.toThrow();

    expect((await query("actor", { id: dock.id }))[0].scope).toBeTruthy();
  });

  it("changes the scope given by name, and has no parent actor", async () => {
    const { run, create, query, dock } = await withActors();
    const deliver = await create("scope", { name: { en: "Deliver" } });

    await run("scflow/update_actor", { id: "Dock", scope: "Deliver" });

    expect((await query("actor", { id: dock.id }))[0].scope).toBe(deliver);
    await expect(run("scflow/update_actor", { id: "Dock", parent_actor: "Campus" })).rejects.toThrow(/additional properties/);
  });

  it("sets, changes and clears the location of an actor, given by name or id", async () => {
    const { run, create, query, dock } = await withActors();
    const havre = await create("location", { name: "Le Havre" });
    const rotterdam = await create("location", { name: "Rotterdam" });

    const placed = await run("scflow/update_actor", { id: "Dock", location: "Le Havre" });
    expect(placed.location).toBe(havre);

    const moved = await run("scflow/update_actor", { id: "Dock", location: rotterdam });
    expect(moved.location).toBe(rotterdam);
    expect((await query("actor", { id: dock.id }))[0].location).toBe(rotterdam);
    expect((await query("location", { id: havre }))[0].actors).toEqual([]);

    const cleared = await run("scflow/update_actor", { id: "Dock", location: null });
    expect(cleared).not.toHaveProperty("location");
    expect((await query("actor", { id: dock.id }))[0].location ?? null).toBeNull();
  });

  it("refuses an unknown location and keeps the current one", async () => {
    const { run, create, query, dock } = await withActors();
    const havre = await create("location", { name: "Le Havre" });
    await run("scflow/update_actor", { id: "Dock", location: "Le Havre" });

    await expect(run("scflow/update_actor", { id: "Dock", location: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);

    expect((await query("actor", { id: dock.id }))[0].location).toBe(havre);
  });

  it("leaves untouched what is not given", async () => {
    const { run, query, dock } = await withActors();
    const before = (await query("actor", { id: dock.id }))[0];

    await run("scflow/update_actor", { id: "Dock", tags: ["x"] });

    const stored = (await query("actor", { id: dock.id }))[0];
    expect(stored.scope).toBe(before.scope);
    expect(stored.name).toBe("Dock");
  });

  it("refuses a move that makes a flow leave its level, and keeps the actor in place", async () => {
    const { run, query, dock } = await withActors();
    await run("scflow/create_item_type", { name: "Part", domain: "physical" });
    await run("scflow/create_item", { name: "Bolt", type: "Part" });
    await run("scflow/create_flow", { source: "Campus", destination: "Dock", item: "Bolt" });
    const before = (await query("actor", { id: dock.id }))[0].scope;
    // another plant with an interior: the dock would be in a level that neither it nor the campus owns
    await run("scflow/create_actor", { name: "Other", type: "Site" });
    await run("scflow/create_scope", { name: "Other lines", owner_actor: "Other" });

    await expect(run("scflow/update_actor", { id: "Dock", scope: "Other lines" })).rejects.toMatchObject({
      details: { rule: "flow_stays_in_level" },
    });

    expect((await query("actor", { id: dock.id }))[0].scope).toBe(before);
    // into the interior of the campus: the campus owns that level, so the flow stays inside it
    await run("scflow/create_scope", { name: "Campus lines", owner_actor: "Campus" });
    await run("scflow/update_actor", { id: "Dock", scope: "Campus lines" });
  });

  it("refuses a move that makes a leg of a route leave its level, naming route_leg_in_level", async () => {
    const { run } = await withActors();
    await run("scflow/create_route_type", { name: "Road", domain: "physical" });
    await run("scflow/create_route", { name: "Shuttle", route_type: "Road" });
    await run("scflow/add_route_stop", { route: "Shuttle", actor: "Campus" });
    await run("scflow/add_route_stop", { route: "Shuttle", actor: "Dock" });
    await run("scflow/create_actor", { name: "Other", type: "Site" });
    await run("scflow/create_scope", { name: "Other lines", owner_actor: "Other" });

    await expect(run("scflow/update_actor", { id: "Dock", scope: "Other lines" })).rejects.toThrow(/route_leg_in_level/);
  });

  it("refuses a call that gives no property to change", async () => {
    const { run } = await withActors();

    await expect(run("scflow/update_actor", { id: "Dock" })).rejects.toThrow(/must NOT have fewer/);
  });

  it("refuses an unknown actor or scope and changes nothing", async () => {
    const { run, query, dock } = await withActors();

    await expect(run("scflow/update_actor", { id: "Ghost", name: "X" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/update_actor", { id: "Dock", name: "X", scope: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);

    expect((await query("actor", { id: dock.id }))[0].name).toBe("Dock");
  });
});

describe("scflow/delete_actor", () => {
  async function withNetwork() {
    const ctx = await setup();
    const { create, run } = ctx;
    await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    const a = await run("scflow/create_actor", { name: "A", type: "Site" });
    const b = await run("scflow/create_actor", { name: "B", type: "Site" });
    const itemType = await create("item_type", { name: { en: "Part" }, domain: "physical" });
    const item = await create("item", { name: "Bolt", type: itemType });
    const flow = await flowBetweenActors(ctx, a.id, b.id, item);
    const held = (await ctx.query("item_at_actor", { actor: a.id }))[0].id as string;
    const transformationType = await create("transformation_type", { name: { en: "Assembly" } });
    const transformation = await create("transformation", { name: "Assemble", type: transformationType, actor: a.id });
    await create("transformation_line", { transformation, role: "consumed", held_item: held });
    return { ...ctx, a, b, item, flow, held, transformation };
  }

  it("deletes an actor given by name that nothing references", async () => {
    const { run, query } = await setup();
    await run("scflow/create_actor_type", { name: "Site" });
    await run("scflow/create_actor", { name: "Lonely", type: "Site" });

    const result = await run("scflow/delete_actor", { id: "Lonely" });

    expect(typeof result.id).toBe("string");
    expect(await query("actor")).toHaveLength(0);
  });

  it("refuses to delete an actor whose held item has a flow, and removes nothing", async () => {
    const { run, query } = await withNetwork();

    await expect(run("scflow/delete_actor", { id: "B" })).rejects.toMatchObject({ code: "constraint_violation" });

    expect(await query("actor")).toHaveLength(2);
    expect(await query("flow")).toHaveLength(1);
  });

  it("refuses to delete an actor that holds an item, and removes nothing", async () => {
    const { run, query, create } = await setup();
    await run("scflow/create_actor_type", { name: "Site" });
    const actor = await run("scflow/create_actor", { name: "Depot", type: "Site" });
    const itemType = await create("item_type", { name: { en: "Part" }, domain: "physical" });
    const item = await create("item", { name: "Bolt", type: itemType });
    await create("item_at_actor", { actor: actor.id, item });

    await expect(run("scflow/delete_actor", { id: "Depot" })).rejects.toMatchObject({ code: "constraint_violation" });

    expect(await query("actor")).toHaveLength(1);
    expect(await query("item_at_actor")).toHaveLength(1);
  });

  it("refuses to delete an actor that runs a transformation, and removes nothing", async () => {
    const { run, query, create } = await setup();
    await run("scflow/create_actor_type", { name: "Site" });
    const actor = await run("scflow/create_actor", { name: "Plant", type: "Site" });
    const transformationType = await create("transformation_type", { name: { en: "Assembly" } });
    await create("transformation", { name: "Assemble", type: transformationType, actor: actor.id });

    await expect(run("scflow/delete_actor", { id: "Plant" })).rejects.toMatchObject({ code: "constraint_violation" });

    expect(await query("actor")).toHaveLength(1);
    expect(await query("transformation")).toHaveLength(1);
  });

  it("removes the flows of its held items, held items and transformations with cascade, and nothing else", async () => {
    const { run, query, a, b, item } = await withNetwork();

    await run("scflow/delete_actor", { id: "A", cascade: true });

    expect(await query("actor", { id: a.id })).toHaveLength(0);
    expect(await query("flow")).toHaveLength(0);
    expect((await query("item_at_actor")).map((held) => held.actor)).toEqual([b.id]);
    expect(await query("transformation")).toHaveLength(0);
    expect(await query("transformation_line")).toHaveLength(0);
    expect(await query("actor", { id: b.id })).toHaveLength(1);
    expect(await query("item", { id: item })).toHaveLength(1);
  });

  it("refuses to delete an actor that owns an interior without cascade, and removes nothing", async () => {
    const { run, query } = await setup();
    await run("scflow/create_actor_type", { name: "Site" });
    await run("scflow/create_actor", { name: "Campus", type: "Site" });
    await run("scflow/create_scope", { name: "Inside", owner_actor: "Campus" });
    await run("scflow/create_actor", { name: "Dock", type: "Site", scope: "Inside" });

    await expect(run("scflow/delete_actor", { id: "Campus" })).rejects.toMatchObject({ code: "constraint_violation" });

    expect(await query("actor")).toHaveLength(2);
    expect(lanesOf(await query("scope"))).toHaveLength(1);
  });

  describe("with cascade on a tree of interiors", () => {
    async function withTree() {
      const ctx = await setup();
      const { create, run } = ctx;
      await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
      const campus = await run("scflow/create_actor", { name: "Campus", type: "Site" });
      await run("scflow/create_scope", { name: "Campus inside", owner_actor: "Campus" });
      const dock = await run("scflow/create_actor", { name: "Dock", type: "Site", scope: "Campus inside" });
      await run("scflow/create_scope", { name: "Dock inside", owner_actor: "Dock" });
      const bay = await run("scflow/create_actor", { name: "Bay", type: "Site", scope: "Dock inside" });
      const outside = await run("scflow/create_actor", { name: "Outside", type: "Site" });
      const itemType = await create("item_type", { name: { en: "Part" }, domain: "physical" });
      const item = await create("item", { name: "Bolt", type: itemType });
      const heldDock = await create("item_at_actor", { actor: dock.id, item });
      const heldOutside = await create("item_at_actor", { actor: outside.id, item });
      const heldBay = await create("item_at_actor", { actor: bay.id, item });
      const heldOutside2 = await create("item_at_actor", { actor: outside.id, item, name: "second" });
      const heldCampus = await create("item_at_actor", { actor: campus.id, item });
      // the bay is in the interior of the dock: the dock reaches it
      await create("flow", { from_held_item: heldDock, to_held_item: heldBay });
      // the campus and the outside actor share the global level
      await create("flow", { from_held_item: heldOutside, to_held_item: heldCampus });
      const flowOther = await create("flow", { from_held_item: heldOutside, to_held_item: heldOutside2 });
      const transformationType = await create("transformation_type", { name: { en: "Assembly" } });
      const transformation = await create("transformation", { name: "Assemble", type: transformationType, actor: bay.id });
      await create("transformation_line", { transformation, role: "consumed", held_item: heldBay });
      await create("note", { annotated: bay.id, content: { en: "Bay note" } });
      await create("note", { annotated: heldDock, content: { en: "Held note" } });
      await create("note", { annotated: outside.id, content: { en: "Outside note" } });
      return { ...ctx, campus, dock, bay, outside, item, flowOther, heldOutside, heldOutside2, transformationType };
    }

    it("deletes the interiors and the actors inside, their flows, held items, transformations and notes", async () => {
      const { run, query, campus, outside, item, flowOther, heldOutside, heldOutside2, transformationType } = await withTree();

      await run("scflow/delete_actor", { id: "Campus", cascade: true });

      expect((await query("actor")).map((actor) => actor.id)).toEqual([outside.id]);
      expect(lanesOf(await query("scope"))).toHaveLength(0);
      expect((await query("flow")).map((flow) => flow.id)).toEqual([flowOther]);
      expect((await query("item_at_actor")).map((held) => held.id).sort()).toEqual([heldOutside, heldOutside2].sort());
      expect(await query("transformation")).toHaveLength(0);
      expect(await query("transformation_line")).toHaveLength(0);
      expect((await query("note")).map((note) => note.content)).toEqual([{ en: "Outside note" }]);
      expect(await query("item", { id: item })).toHaveLength(1);
      expect(await query("transformation_type", { id: transformationType })).toHaveLength(1);
      expect(await query("actor", { id: campus.id })).toHaveLength(0);
    });

    it("deletes only the interior of a middle actor, and the actors inside it", async () => {
      const { run, query, campus, dock } = await withTree();

      await run("scflow/delete_actor", { id: "Dock", cascade: true });

      const remaining = (await query("actor")).map((actor) => actor.id);
      expect(remaining).toContain(campus.id);
      expect(remaining).not.toContain(dock.id);
      expect(await query("actor")).toHaveLength(2);
      expect(lanesOf(await query("scope"))).toHaveLength(1);
    });

    it("refuses an actor that owns an interior without cascade and removes nothing", async () => {
      const { run, query } = await withTree();

      await expect(run("scflow/delete_actor", { id: "Campus" })).rejects.toMatchObject({ code: "constraint_violation" });

      expect(await query("actor")).toHaveLength(4);
      expect(await query("flow")).toHaveLength(3);
    });
  });

  it("refuses an unknown actor", async () => {
    const { run } = await setup();

    await expect(run("scflow/delete_actor", { id: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
  });
});

describe("scflow/delete_actor_type", () => {
  async function withTypes() {
    const ctx = await setup();
    const { create, run } = ctx;
    const site = await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    const carrier = await create("actor_type", { name: { en: "Carrier" }, domains: ["physical"] });
    const campus = await run("scflow/create_actor", { name: "Campus", type: "Site" });
    await run("scflow/create_scope", { name: "Inside", owner_actor: "Campus" });
    const dock = await run("scflow/create_actor", { name: "Dock", type: "Site", scope: "Inside" });
    const truck = await run("scflow/create_actor", { name: "Truck", type: "Carrier" });
    const itemType = await create("item_type", { name: { en: "Part" }, domain: "physical" });
    const item = await create("item", { name: "Bolt", type: itemType });
    await flowBetweenActors(ctx, campus.id, dock.id, item);
    await create("note", { annotated: dock.id, content: { en: "Dock note" } });
    return { ...ctx, site, carrier, campus, dock, truck };
  }

  it("deletes a type that no actor uses, given by name", async () => {
    const { run, query, create } = await setup();
    await create("actor_type", { name: { en: "Unused" }, domains: ["physical"] });

    const result = await run("scflow/delete_actor_type", { id: "Unused" });

    expect(typeof result.id).toBe("string");
    expect(await query("actor_type")).toHaveLength(0);
  });

  it("refuses a type that actors use without cascade, and removes nothing", async () => {
    const { run, query } = await withTypes();

    await expect(run("scflow/delete_actor_type", { id: "Site" })).rejects.toMatchObject({ code: "constraint_violation" });

    expect(await query("actor_type")).toHaveLength(2);
    expect(await query("actor")).toHaveLength(3);
  });

  it("deletes the actors of the type with their full cascade, and the type", async () => {
    const { run, query, truck, carrier } = await withTypes();

    await run("scflow/delete_actor_type", { id: "Site", cascade: true });

    expect((await query("actor")).map((actor) => actor.id)).toEqual([truck.id]);
    expect((await query("actor_type")).map((type) => type.id)).toEqual([carrier]);
    expect(await query("flow")).toHaveLength(0);
    expect(await query("item_at_actor")).toHaveLength(0);
    expect(await query("note")).toHaveLength(0);
    expect(lanesOf(await query("scope"))).toHaveLength(0);
  });

  it("refuses an unknown type", async () => {
    const { run } = await setup();

    await expect(run("scflow/delete_actor_type", { id: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
  });
});

describe("scflow/delete_scope", () => {
  async function withScopes() {
    const ctx = await setup();
    const { create, run } = ctx;
    const make = await create("scope", { name: { en: "Make" } });
    const deliver = await create("scope", { name: { en: "Deliver" } });
    const site = await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    const plant = await run("scflow/create_actor", { name: "Plant", type: "Site", scope: "Make" });
    await run("scflow/create_scope", { name: "Plant lines", owner_actor: "Plant" });
    const line = await run("scflow/create_actor", { name: "Line", type: "Site", scope: "Plant lines" });
    const hub = await run("scflow/create_actor", { name: "Hub", type: "Site", scope: "Deliver" });
    const itemType = await create("item_type", { name: { en: "Part" }, domain: "physical" });
    const item = await create("item", { name: "Bolt", type: itemType });
    await flowBetweenActors(ctx, hub.id, plant.id, item);
    await create("note", { annotated: line.id, content: { en: "Line note" } });
    return { ...ctx, make, deliver, site, plant, line, hub };
  }

  it("deletes a scope that no actor uses, given by name", async () => {
    const { run, query, create } = await setup();
    await create("scope", { name: { en: "Empty" } });

    await run("scflow/delete_scope", { id: "Empty" });

    expect(lanesOf(await query("scope"))).toHaveLength(0);
  });

  it("refuses a scope that actors use without cascade, and removes nothing", async () => {
    const { run, query } = await withScopes();

    await expect(run("scflow/delete_scope", { id: "Make" })).rejects.toMatchObject({ code: "constraint_violation" });

    expect(lanesOf(await query("scope"))).toHaveLength(3);
    expect(await query("actor")).toHaveLength(3);
  });

  it("deletes the actors of the scope with their interiors, flows and notes, and the scope", async () => {
    const { run, query, deliver, hub } = await withScopes();

    await run("scflow/delete_scope", { id: "Make", cascade: true });

    expect((await query("actor")).map((actor) => actor.id)).toEqual([hub.id]);
    expect(lanesOf(await query("scope")).map((scope) => scope.id)).toEqual([deliver]);
    expect(await query("flow")).toHaveLength(0);
    expect(await query("note")).toHaveLength(0);
  });

  it("refuses the global scope, which is never deleted", async () => {
    const { run, query } = await setup();
    const [global] = await query("global_scope");

    await expect(run("scflow/delete_scope", { id: global.id, cascade: true })).rejects.toThrow(/never deleted/);

    expect(await query("global_scope")).toHaveLength(1);
  });

  it("refuses an unknown scope", async () => {
    const { run } = await setup();

    await expect(run("scflow/delete_scope", { id: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
  });
});

describe("scflow/create_actor, inside another actor", () => {
  async function plant() {
    const ctx = await setup();
    await ctx.create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    await ctx.run("scflow/create_actor", { name: "Lyon", type: "Site" });
    return ctx;
  }

  it("creates the interior of an actor that has none, and the actor in it", async () => {
    const { run, query } = await plant();

    const line = await run("scflow/create_actor", { name: "Line 1", type: "Site", inside: "Lyon" });

    const lyon = (await query("actor", { name: "Lyon" }))[0];
    const interiors = await query("scope", { owner_actor: lyon.id });
    expect(interiors).toHaveLength(1);
    expect(line.scope).toBe(interiors[0].id);
  });

  it("adds the actor to the interior that exists, without duplicating it", async () => {
    const { run, query } = await plant();

    const first = await run("scflow/create_actor", { name: "Line 1", type: "Site", inside: "Lyon" });
    const second = await run("scflow/create_actor", { name: "Line 2", type: "Site", inside: "Lyon" });

    expect(second.scope).toBe(first.scope);
    const lyon = (await query("actor", { name: "Lyon" }))[0];
    expect(await query("scope", { owner_actor: lyon.id })).toHaveLength(1);
  });

  it("uses the interior that was made with create_scope", async () => {
    const { run } = await plant();
    const interior = await run("scflow/create_scope", { name: "Inside", owner_actor: "Lyon" });

    const line = await run("scflow/create_actor", { name: "Line 1", type: "Site", inside: "Lyon" });

    expect(line.scope).toBe(interior.id);
  });

  it("refuses scope and inside together, and writes nothing", async () => {
    const { run, query } = await plant();
    await run("scflow/create_scope", { type: "Region", name: "Lane" });

    await expect(run("scflow/create_actor", { name: "Line 1", type: "Site", inside: "Lyon", scope: "Lane" })).rejects.toThrow(
      /scope or inside, not both/,
    );

    expect(await query("actor", { name: "Line 1" })).toHaveLength(0);
    expect((await query("scope")).filter((scope) => scope.owner_actor)).toHaveLength(0);
  });

  it("refuses an unknown actor, and an unknown type without leaving an interior", async () => {
    const { run, query } = await plant();

    await expect(run("scflow/create_actor", { name: "Line 1", type: "Site", inside: "Nowhere" })).rejects.toThrow();
    await expect(run("scflow/create_actor", { name: "Line 1", type: "Nope", inside: "Lyon" })).rejects.toThrow();

    expect((await query("scope")).filter((scope) => scope.owner_actor)).toHaveLength(0);
  });

  it("keeps the name of the new actor unique in its level", async () => {
    const { run, query } = await plant();
    await run("scflow/create_actor", { name: "Line 1", type: "Site", inside: "Lyon" });

    await expect(run("scflow/create_actor", { name: "Line 1", type: "Site", inside: "Lyon" })).rejects.toThrow();
    await run("scflow/create_actor", { name: "Paris", type: "Site" });
    await run("scflow/create_actor", { name: "Line 1", type: "Site", inside: "Paris" });

    expect(await query("actor", { name: "Line 1" })).toHaveLength(2);
  });

  it("shows inside in the parameters of the action", () => {
    const action = ACTIONS.find((candidate) => candidate.id === "scflow/create_actor")!;
    expect(Object.keys(action.parameters.properties)).toContain("inside");
    expect(action.parameters.required).toEqual(["name", "type"]);
  });
});

describe("scflow/update_scope", () => {
  it("renames a lane and changes its description and tags", async () => {
    const { run, query } = await setup();
    const make = await run("scflow/create_scope", { type: "Region", name: "Make", description: "Production lane" });

    const renamed = await run("scflow/update_scope", { id: "Make", name: "Manufacture", description: { fr: "Fabrication" }, tags: ["core"] });

    expect(renamed).toMatchObject({ id: make.id, name: { en: "Manufacture" } });
    expect(lanesOf(await query("scope"))[0]).toMatchObject({ description: { en: "Production lane", fr: "Fabrication" }, tags: ["core"] });
    expect(await run("scflow/update_scope", { id: "Manufacture", name: { fr: "Fabriquer" } })).toMatchObject({ name: { en: "Manufacture", fr: "Fabriquer" } });
  });

  it("refuses a name already taken in the level, and keeps the name", async () => {
    const { run } = await setup();
    await run("scflow/create_scope", { type: "Region", name: "Make" });
    await run("scflow/create_scope", { type: "Region", name: "Deliver" });
    const east = await run("scflow/create_scope", { type: "Region", name: "East", parent_scope: "Make" });

    await expect(run("scflow/update_scope", { id: "Deliver", name: "Make" })).rejects.toMatchObject({ code: "rule_violation" });
    // the same name in another level is fine
    expect(await run("scflow/update_scope", { id: east.id, name: "Deliver" })).toMatchObject({ name: { en: "Deliver" } });
    expect(await run("scflow/update_scope", { id: "Global / Deliver", name: "Deliver" })).toMatchObject({ name: { en: "Deliver" } });
  });

  it("refuses a new name for the interior of an actor, but accepts a description", async () => {
    const { run, create } = await setup();
    await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    await run("scflow/create_actor", { name: "Plant", type: "Site" });
    const interior = await run("scflow/create_scope", { name: "Lines", owner_actor: "Plant" });

    await expect(run("scflow/update_scope", { id: interior.id, name: "Other" })).rejects.toThrow(/interior of an actor takes no new name/);
    expect(await run("scflow/update_scope", { id: interior.id, description: "Detail of the plant" })).toMatchObject({ name: { en: "Lines" } });
  });

  it("refuses an unknown scope and a call that changes nothing", async () => {
    const { run } = await setup();
    await run("scflow/create_scope", { type: "Region", name: "Make" });

    await expect(run("scflow/update_scope", { id: "Ghost", name: "X" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/update_scope", { id: "Make" })).rejects.toThrow();
  });
});

describe("the type of a scope", () => {
  async function world() {
    const ctx = await setup();
    await ctx.create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    await ctx.run("scflow/create_actor", { name: "Plant", type: "Site" });
    await ctx.run("scflow/create_scope_type", { name: { en: "Market" }, description: "A commercial market" });
    return ctx;
  }

  it("creates a scope type, with a localized name, a description and tags", async () => {
    const { run, query } = await setup();

    const type = await run("scflow/create_scope_type", { name: { en: "Partner", fr: "Partenaire" }, description: "An outside company", tags: ["external"] });

    expect(type.name).toEqual({ en: "Partner", fr: "Partenaire" });
    expect((await query("scope_type")).find((t) => t.id === type.id)).toMatchObject({ description: { en: "An outside company" }, tags: ["external"] });
    await expect(run("scflow/create_scope_type", { name: "Partner" })).rejects.toThrow();
  });

  it("makes a lane with a type given by name, and returns the type", async () => {
    const { run } = await world();

    const lane = await run("scflow/create_scope", { name: "Europe", type: "Market" });
    const east = await run("scflow/create_scope", { name: "East", type: "Market", parent_scope: "Europe" });

    expect(lane.type).toBeDefined();
    expect(east).toMatchObject({ parent_scope: lane.id, type: lane.type });
  });

  it("refuses a lane with no type, and writes nothing", async () => {
    const { run, query } = await world();

    await expect(run("scflow/create_scope", { name: "Europe" })).rejects.toThrow(/must have a type/);
    await expect(run("scflow/create_scope", { name: "Europe", parent_scope: "Global" })).rejects.toThrow(/must have a type/);
    expect(lanesOf(await query("scope"))).toHaveLength(0);
  });

  it("refuses a type on an interior and on the global scope", async () => {
    const { run, createRaw, create, query } = await world();
    const market = (await query("scope_type"))[0].id;
    const plant = (await query("actor"))[0].id;
    const [global] = await query("global_scope");

    await expect(run("scflow/create_scope", { name: "Lines", owner_actor: "Plant", type: "Market" })).rejects.toThrow(/interior of an actor has no type/);
    await expect(createRaw("scope", { name: { en: "Lines" }, owner_actor: plant, type: market })).rejects.toMatchObject({ code: "rule_violation", details: { rule: "container_has_no_type" } });
    await expect(run("scflow/update_scope", { id: global.id, type: "Market" })).rejects.toThrow(/no type/);
    await expect(createRaw("scope", { name: { en: "Lane" }, parent_scope: global.id })).rejects.toMatchObject({ code: "rule_violation", details: { rule: "lane_has_type" } });
    const interior = await run("scflow/create_scope", { name: "Lines", owner_actor: "Plant" });
    await expect(run("scflow/update_scope", { id: interior.id, type: "Market" })).rejects.toThrow(/no type/);
    await expect(create("scope", { name: { en: "Lane" }, owner_actor: plant })).rejects.toMatchObject({ details: { rule: "interior_unique" } });
  });

  it("changes the type of a lane", async () => {
    const { run } = await world();
    const partner = await run("scflow/create_scope_type", { name: "Partner" });
    const lane = await run("scflow/create_scope", { name: "Acme", type: "Market" });

    const updated = await run("scflow/update_scope", { id: "Acme", type: "Partner" });

    expect(updated.type).toBe(partner.id);
    expect(updated.type).not.toBe(lane.type);
    await expect(run("scflow/update_scope", { id: "Acme", type: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
  });

  it("deletes a type that no scope uses, and refuses one in use unless cascade, as for an actor type", async () => {
    const { run, query } = await world();
    await run("scflow/create_scope_type", { name: "Unused" });
    await run("scflow/create_scope", { name: "Europe", type: "Market" });
    const east = await run("scflow/create_scope", { name: "East", type: "Market", parent_scope: "Europe" });
    await run("scflow/create_actor", { name: "Depot", type: "Site", scope: east.id });

    await run("scflow/delete_scope_type", { id: "Unused" });
    await expect(run("scflow/delete_scope_type", { id: "Market" })).rejects.toMatchObject({ code: "constraint_violation" });
    expect(lanesOf(await query("scope"))).toHaveLength(2);

    await run("scflow/delete_scope_type", { id: "Market", cascade: true });

    expect(lanesOf(await query("scope"))).toHaveLength(0);
    expect((await query("actor")).map((a) => a.name)).toEqual(["Plant"]);
    expect((await query("scope_type")).map((t) => t.name.en)).toEqual(["Region"]);
  });

  it("reports what the deletion of a scope type would remove", async () => {
    const { run } = await world();
    await run("scflow/create_scope", { name: "Europe", type: "Market" });
    await run("scflow/create_actor", { name: "Depot", type: "Site", scope: "Europe" });

    const impact = await run("scflow/inspect_delete_impact", { targets: [{ schema: "scope_type", ref: "Market" }] });

    expect(impact.cascaded.scopes).toHaveLength(1);
    expect(impact.cascaded.actors).toHaveLength(1);
  });
});
