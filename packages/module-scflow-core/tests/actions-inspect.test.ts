import { describe, expect, it } from "vitest";
import { ACTIONS } from "../src/index.js";
import { setupActions as setup } from "./actions-helpers.js";

async function withNetwork() {
  const ctx = await setup();
  const { create, run } = ctx;
  await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
  const campus = await run("scflow/create_actor", { name: "Campus", type: "Site" });
  // the dock is inside the campus, and the bay inside the dock
  await run("scflow/create_scope", { name: "Campus inside", owner_actor: "Campus" });
  const dock = await run("scflow/create_actor", { name: "Dock", type: "Site", scope: "Campus inside" });
  await run("scflow/create_scope", { name: "Dock inside", owner_actor: "Dock" });
  const bay = await run("scflow/create_actor", { name: "Bay", type: "Site", scope: "Dock inside" });
  const outside = await run("scflow/create_actor", { name: "Outside", type: "Site" });
  const hub = await run("scflow/create_actor", { name: "Hub", type: "Site" });
  const itemType = await create("item_type", { name: { en: "Part" }, domain: "physical" });
  const bolt = await create("item", { name: "Bolt", type: itemType });
  const nut = await create("item", { name: "Nut", type: itemType });
  const heldDock = await create("item_at_actor", { actor: dock.id, item: bolt });
  const heldBay = await create("item_at_actor", { actor: bay.id, item: bolt });
  const heldOutside = await create("item_at_actor", { actor: outside.id, item: bolt });
  const heldCampus = await create("item_at_actor", { actor: campus.id, item: bolt });
  const heldHub = await create("item_at_actor", { actor: hub.id, item: bolt });
  // a flow links two held items of one level, or the held items of an actor and of an actor inside it
  const flowIn = await create("flow", { from_held_item: heldDock, to_held_item: heldBay });
  const flowOut = await create("flow", { from_held_item: heldDock, to_held_item: heldCampus });
  await create("flow", { from_held_item: heldHub, to_held_item: heldOutside });
  const heldNut = await create("item_at_actor", { actor: outside.id, item: nut });
  const transformationType = await create("transformation_type", { name: { en: "Assembly" } });
  const assemble = await create("transformation", { name: "Assemble", type: transformationType, actor: bay.id });
  await create("transformation", { name: "Pack", type: transformationType, actor: dock.id });
  const line = await create("transformation_line", { transformation: assemble, role: "consumed", held_item: heldBay });
  await create("note", { annotated: bay.id, content: { en: "Bay note" } });
  await create("note", { annotated: heldDock, content: { en: "Held note" } });
  await create("note", { annotated: flowIn, content: { en: "Flow note" } });
  await create("note", { annotated: line, content: { en: "Line note" } });
  await create("note", { annotated: outside.id, content: { en: "Outside note" } });
  return { ...ctx, campus, dock, bay, outside, hub, bolt, nut, flowIn, flowOut, heldOutside, heldCampus, heldHub, heldDock, heldBay, heldNut };
}

const names = (entries: { label: string }[]) => entries.map((entry) => entry.label).sort();

describe("scflow/inspect_delete_impact", () => {
  it("is a read action registered in ACTIONS", () => {
    const action = ACTIONS.find((candidate) => candidate.id === "scflow/inspect_delete_impact");

    expect(action).toBeDefined();
    expect(action?.kind).toBe("read");
  });

  it("reports the actors and scopes inside, flows, held items, transformations, lines and notes of an actor", async () => {
    const { run, campus, dock, bay, heldDock, heldBay, heldCampus, flowIn, flowOut } = await withNetwork();

    const impact = await run<any>("scflow/inspect_delete_impact", { targets: [{ schema: "actor", ref: "Campus" }] });

    expect(impact.targets).toEqual([{ schema: "actor", id: campus.id, label: "Campus" }]);
    expect(impact.cascaded.actors).toEqual(
      expect.arrayContaining([
        { id: dock.id, label: "Dock", isInside: true },
        { id: bay.id, label: "Bay", isInside: true },
      ]),
    );
    expect(impact.cascaded.actors).toHaveLength(2);
    expect(impact.cascaded.flows.map((flow: any) => flow.id).sort()).toEqual([flowIn, flowOut].sort());
    expect(impact.cascaded.heldItems.map((held: any) => held.id).sort()).toEqual([heldDock, heldBay, heldCampus].sort());
    expect(impact.cascaded.heldItems[0]).toMatchObject({ itemName: "Bolt" });
    expect(names(impact.cascaded.transformations)).toEqual(["Assemble", "Pack"]);
    expect(impact.cascaded.items).toEqual([]);
    expect(impact.cascaded.transformationLines).toBe(1);
    expect(impact.cascaded.notes).toBe(4);
    expect(names(impact.cascaded.scopes)).toEqual(["Campus inside", "Dock inside"]);
    expect(impact.counts).toEqual({
      actors: 2,
      scopes: 2,
      flows: 2,
      items: 0,
      heldItems: 3,
      transformations: 2,
      transformationLines: 1,
      conversions: 0,
      sources: 0,
      demands: 0,
      routeStops: 0,
      notes: 4,
      total: 16,
    });
    expect(impact.hasSideEffects).toBe(true);
  });

  it("counts the sources and the demands of the held items that a cascade deletes", async () => {
    const { run, heldDock } = await withNetwork();
    await run("scflow/add_source", { actor: "Dock", item: "Bolt" });
    await run("scflow/add_source", { actor: "Dock", item: "Bolt" });
    await run("scflow/add_demand", { actor: "Bay", item: "Bolt" });
    await run("scflow/add_demand", { actor: "Outside", item: "Bolt" });

    const held = await run("scflow/inspect_delete_impact", { targets: [{ schema: "item_at_actor", ref: heldDock }] });
    const actor = await run("scflow/inspect_delete_impact", { targets: [{ schema: "actor", ref: "Bay" }] });

    expect(held.counts).toMatchObject({ sources: 2, demands: 0 });
    expect(held.cascaded).toMatchObject({ sources: 2, demands: 0 });
    expect(actor.counts).toMatchObject({ sources: 0, demands: 1 });
  });

  it("counts an entity once when a parent actor and its descendants are all targets", async () => {
    const { run, query } = await withNetwork();

    const impact = await run<any>("scflow/inspect_delete_impact", {
      targets: [
        { schema: "actor", ref: "Campus" },
        { schema: "actor", ref: "Dock" },
        { schema: "actor", ref: "Bay" },
        { schema: "actor", ref: "Campus" },
      ],
    });

    expect(impact.targets.map((target: any) => target.label)).toEqual(["Campus", "Dock", "Bay"]);
    expect(impact.cascaded.actors).toEqual([]);
    expect(impact.counts).toEqual({
      actors: 0,
      scopes: 2,
      flows: 2,
      items: 0,
      heldItems: 3,
      transformations: 2,
      transformationLines: 1,
      conversions: 0,
      sources: 0,
      demands: 0,
      routeStops: 0,
      notes: 4,
      total: 14,
    });
    expect(await query("actor")).toHaveLength(5);
  });

  it("reports the actors of a type, flagging the ones that are inside another actor", async () => {
    const { run, campus, dock, bay, outside, hub } = await withNetwork();

    const impact = await run<any>("scflow/inspect_delete_impact", { targets: [{ schema: "actor_type", ref: "Site" }] });

    expect(impact.cascaded.actors).toHaveLength(5);
    const flagged = impact.cascaded.actors.filter((actor: any) => actor.isInside).map((actor: any) => actor.id);
    expect(flagged.sort()).toEqual([dock.id, bay.id].sort());
    const roots = impact.cascaded.actors.filter((actor: any) => !actor.isInside).map((actor: any) => actor.id);
    expect(roots.sort()).toEqual([campus.id, outside.id, hub.id].sort());
    expect(impact.counts.flows).toBe(3);
    expect(impact.counts.notes).toBe(5);
  });

  it("reports the usages of an item, the flows that carry it included", async () => {
    const { run, heldDock, heldBay, heldOutside, heldCampus, heldHub } = await withNetwork();

    const impact = await run<any>("scflow/inspect_delete_impact", { targets: [{ schema: "item", ref: "Bolt" }] });

    expect(impact.cascaded.heldItems.map((held: any) => held.id).sort()).toEqual(
      [heldDock, heldBay, heldOutside, heldCampus, heldHub].sort(),
    );
    expect(impact.cascaded.flows).toHaveLength(3);
    expect(impact.counts).toMatchObject({ actors: 0, flows: 3, heldItems: 5, transformationLines: 1, notes: 3, total: 12 });
  });

  it("reports what a flow, a transformation type and a scope would remove", async () => {
    const { run, flowIn, create } = await withNetwork();
    const scope = await create("scope", { name: { en: "Make" } });

    const flow = await run<any>("scflow/inspect_delete_impact", { targets: [{ schema: "flow", ref: flowIn }] });
    const type = await run<any>("scflow/inspect_delete_impact", {
      targets: [{ schema: "transformation_type", ref: "Assembly" }],
    });
    const emptyScope = await run<any>("scflow/inspect_delete_impact", { targets: [{ schema: "scope", ref: "Make" }] });

    expect(flow.counts).toMatchObject({ notes: 1, total: 1 });
    expect(flow.targets[0].label).toBe("Dock → Bay (Bolt)");
    expect(type.counts).toMatchObject({ transformations: 2, transformationLines: 1, notes: 1, total: 4 });
    expect(emptyScope.targets[0].id).toBe(scope);
    expect(emptyScope.hasSideEffects).toBe(false);
  });

  it("reports no side effect for a held item that no line uses", async () => {
    const { run, heldNut } = await withNetwork();

    const impact = await run<any>("scflow/inspect_delete_impact", { targets: [{ schema: "item_at_actor", ref: heldNut }] });

    expect(impact.counts.total).toBe(0);
    expect(impact.hasSideEffects).toBe(false);
  });

  it("changes nothing", async () => {
    const { run, query } = await withNetwork();
    const before = [await query("actor"), await query("flow"), await query("note")].map((rows) => rows.length);

    await run("scflow/inspect_delete_impact", { targets: [{ schema: "actor_type", ref: "Site" }] });

    expect([await query("actor"), await query("flow"), await query("note")].map((rows) => rows.length)).toEqual(before);
  });

  it("refuses a call without targets, an unknown schema and an unknown reference", async () => {
    const { run } = await withNetwork();

    await expect(run("scflow/inspect_delete_impact", { targets: [] })).rejects.toThrow(/targets/);
    await expect(run("scflow/inspect_delete_impact", {})).rejects.toThrow(/targets/);
    await expect(
      run("scflow/inspect_delete_impact", { targets: [{ schema: "note", ref: "x" }] }),
    ).rejects.toThrow(/schema/);
    await expect(
      run("scflow/inspect_delete_impact", { targets: [{ schema: "actor", ref: "Ghost" }] }),
    ).rejects.toThrow(/ref/);
  });
});
