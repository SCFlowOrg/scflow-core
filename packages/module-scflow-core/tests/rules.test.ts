import { describe, expect, it } from "vitest";
import { setupActions } from "./actions-helpers.js";

/**
 * The network rules of `docs/spec/implementation.md`, Network Rules, declared
 * on the schemas: each is refused by the engine, whichever write breaks it.
 * The data is written below the actions, so each test stands on the schemas
 * alone; each rule has a case that is refused and a case that is accepted.
 */

const refusedBy = (rule: string) => ({ code: "rule_violation", details: { rule } });

/** A dataset with actor types, item types and items, and helpers to write actors and held items. */
async function world() {
  const setup = await setupActions();
  const { create, query } = setup;
  const site = await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
  const bank = await create("actor_type", { name: { en: "Bank" }, domains: ["financial"] });
  const part = await create("item_type", { name: { en: "Part" }, domain: "physical" });
  const money = await create("item_type", { name: { en: "Money" }, domain: "financial" });
  const actor = (name: string, scope?: string, type = site) => create("actor", { name, type, ...(scope !== undefined ? { scope } : {}) });
  const held = (actorId: string, item: string, name?: string) => create("held_item", { holder: actorId, item, ...(name !== undefined ? { name } : {}) });
  const flow = (from: string, to: string, more: Record<string, unknown> = {}) => create("flow", { from_held_item: from, to_held_item: to, ...more });
  const bolt = await create("item", { name: "Bolt", type: part });
  const nut = await create("item", { name: "Nut", type: part });
  const euro = await create("item", { name: "Euro", type: money });
  return { ...setup, site, bank, part, money, actor, held, flow, bolt, nut, euro };
}

/** Two actors that each hold the bolt. */
async function bolts() {
  const w = await world();
  const plant = await w.actor("Plant");
  const depot = await w.actor("Depot");
  return { ...w, plant, depot, from: await w.held(plant, w.bolt), to: await w.held(depot, w.bolt) };
}

describe("held_item_domain", () => {
  it("refuses a held item outside the domains of the actor", async () => {
    const { actor, held, euro, query } = await world();
    await expect(held(await actor("Plant"), euro)).rejects.toMatchObject(refusedBy("held_item_domain"));
    expect(await query("held_item")).toHaveLength(0);
  });

  it("accepts a held item of a domain of the actor", async () => {
    const { actor, held, bolt, query } = await world();
    await held(await actor("Plant"), bolt);
    expect(await query("held_item")).toHaveLength(1);
  });

  it("refuses a change of the type of an actor when a held item no longer fits", async () => {
    const { actor, held, bolt, bank, update } = await world();
    const plant = await actor("Plant");
    await held(plant, bolt);
    await expect(update("actor", plant, { type: bank })).rejects.toMatchObject(refusedBy("held_item_domain"));
  });
});

describe("held_item_unique", () => {
  it("refuses a second held item of the same item under the same name", async () => {
    const { actor, held, bolt } = await world();
    const plant = await actor("Plant");
    await held(plant, bolt);
    await expect(held(plant, bolt)).rejects.toMatchObject(refusedBy("held_item_unique"));
    await held(plant, bolt, "quarantine");
    await expect(held(plant, bolt, "quarantine")).rejects.toMatchObject(refusedBy("held_item_unique"));
  });

  it("accepts the same item under another name, and the same name for another item", async () => {
    const { actor, held, bolt, nut, query } = await world();
    const plant = await actor("Plant");
    await held(plant, bolt);
    await held(plant, bolt, "quarantine");
    await held(plant, nut, "quarantine");
    expect(await query("held_item")).toHaveLength(3);
  });
});

describe("flow_same_item", () => {
  it("refuses a flow between held items of two items", async () => {
    const { depot, from, held, nut, flow } = await bolts();
    await expect(flow(from, await held(depot, nut))).rejects.toMatchObject(refusedBy("flow_same_item"));
  });

  it("accepts a flow between held items of one item", async () => {
    const { from, to, flow, query } = await bolts();
    await flow(from, to);
    expect(await query("flow")).toHaveLength(1);
  });
});

describe("flow_distinct_held_items", () => {
  it("refuses a flow that loops on one held item", async () => {
    const { from, flow } = await bolts();
    await expect(flow(from, from)).rejects.toMatchObject(refusedBy("flow_distinct_held_items"));
  });

  it("accepts a transfer between two held items of one actor, told apart by their names", async () => {
    const { plant, from, held, bolt, flow, query } = await bolts();
    await flow(from, await held(plant, bolt, "quarantine"));
    expect(await query("flow")).toHaveLength(1);
  });
});

describe("a flow between any two actors", () => {
  it("accepts a flow between held items of one item, whatever the scopes of their actors", async () => {
    const { create, actor, held, bolt, flow, query } = await world();
    const east = await create("scope", { name: { en: "East" } });
    const west = await create("scope", { name: { en: "West" } });
    const plant = await actor("Plant", east);
    const depot = await actor("Depot", west);
    const shop = await actor("Shop");
    const from = await held(plant, bolt);
    await flow(from, await held(depot, bolt));
    await flow(from, await held(shop, bolt));
    expect(await query("flow")).toHaveLength(2);
  });
});

describe("flow_unique", () => {
  /** A road route that stops at both actors. */
  async function road(w: Awaited<ReturnType<typeof bolts>>, name: string) {
    const type = (await w.query("route_type"))[0]?.id ?? (await w.create("route_type", { name: { en: "Road" }, domains: ["physical"] }));
    const route = await w.create("route", { name, route_type: type });
    await w.create("route_stop", { route, actor: w.plant, sequence: 1 });
    await w.create("route_stop", { route, actor: w.depot, sequence: 2 });
    return route;
  }

  it("refuses a second flow between the same two held items with no route, and with the same route", async () => {
    const w = await bolts();
    const shuttle = await road(w, "Shuttle");
    await w.flow(w.from, w.to);
    await expect(w.flow(w.from, w.to)).rejects.toMatchObject(refusedBy("flow_unique"));
    await w.flow(w.from, w.to, { route: shuttle });
    await expect(w.flow(w.from, w.to, { route: shuttle })).rejects.toMatchObject(refusedBy("flow_unique"));
    expect(await w.query("flow")).toHaveLength(2);
  });

  it("accepts the same held items on another route, and the reverse flow", async () => {
    const w = await bolts();
    const first = await road(w, "Shuttle");
    const second = await road(w, "Truck");
    await w.flow(w.from, w.to, { route: first });
    await w.flow(w.from, w.to, { route: second });
    await w.flow(w.to, w.from);
    expect(await w.query("flow")).toHaveLength(3);
  });
});

describe("flow_item_type_domain", () => {
  it("refuses a flow type of another domain than the item of the flow", async () => {
    const { from, to, flow, create } = await bolts();
    const payment = await create("flow_type", { name: { en: "Payment" }, domain: "financial" });
    await expect(flow(from, to, { type: payment })).rejects.toMatchObject(refusedBy("flow_item_type_domain"));
  });

  it("accepts a flow type of the domain of the item", async () => {
    const { from, to, flow, create, query } = await bolts();
    const delivery = await create("flow_type", { name: { en: "Delivery" }, domain: "physical" });
    await flow(from, to, { type: delivery });
    expect(await query("flow")).toHaveLength(1);
  });
});

describe("the rules on routes", () => {
  async function onRoute(domain: "physical" | "financial" = "physical") {
    const w = await bolts();
    const type = await w.create("route_type", { name: { en: "Carrier" }, domains: [domain] });
    const route = await w.create("route", { name: "Shuttle", route_type: type });
    return { ...w, route };
  }
  const violated = (error: any) => (error.details.violations as { rule: string }[]).map((v) => v.rule);

  it("route_stops_hold_flow_destination: refuses a flow on a route that does not stop at both ends, and accepts one that does", async () => {
    const { plant, depot, from, to, flow, create, route, query } = await onRoute();
    await create("route_stop", { route, actor: plant, sequence: 1 });
    await expect(flow(from, to, { route })).rejects.toMatchObject(refusedBy("route_stops_hold_flow_destination"));
    await create("route_stop", { route, actor: depot, sequence: 2 });
    await flow(from, to, { route });
    expect(await query("flow")).toHaveLength(1);
  });

  it("route_item_domain: refuses an item of another domain than the route type, and accepts the same domain", async () => {
    const wire = await onRoute("financial");
    await wire.create("route_stop", { route: wire.route, actor: wire.plant, sequence: 1 });
    await wire.create("route_stop", { route: wire.route, actor: wire.depot, sequence: 2 });
    await expect(wire.flow(wire.from, wire.to, { route: wire.route })).rejects.toMatchObject(refusedBy("route_item_domain"));

    const road = await onRoute();
    await road.create("route_stop", { route: road.route, actor: road.plant, sequence: 1 });
    await road.create("route_stop", { route: road.route, actor: road.depot, sequence: 2 });
    await road.flow(road.from, road.to, { route: road.route });
    expect(await road.query("flow")).toHaveLength(1);
  });

  it("route_flow_type_domain: refuses a flow type of another domain than the route type, and accepts the same domain", async () => {
    const wire = await onRoute("financial");
    await wire.create("route_stop", { route: wire.route, actor: wire.plant, sequence: 1 });
    await wire.create("route_stop", { route: wire.route, actor: wire.depot, sequence: 2 });
    const delivery = await wire.create("flow_type", { name: { en: "Delivery" }, domain: "physical" });
    const error = await wire.flow(wire.from, wire.to, { route: wire.route, type: delivery }).catch((e) => e);
    expect(error).toMatchObject({ code: "rule_violation" });
    expect(violated(error)).toContain("route_flow_type_domain");

    const road = await onRoute();
    await road.create("route_stop", { route: road.route, actor: road.plant, sequence: 1 });
    await road.create("route_stop", { route: road.route, actor: road.depot, sequence: 2 });
    const physical = await road.create("flow_type", { name: { en: "Delivery" }, domain: "physical" });
    await road.flow(road.from, road.to, { route: road.route, type: physical });
    expect(await road.query("flow")).toHaveLength(1);
  });

  it("route_stop_sequence_unique: refuses two stops with one sequence, and accepts two sequences", async () => {
    const { plant, depot, create, route, query } = await onRoute();
    await create("route_stop", { route, actor: plant, sequence: 1 });
    await expect(create("route_stop", { route, actor: depot, sequence: 1 })).rejects.toMatchObject(refusedBy("route_stop_sequence_unique"));
    await create("route_stop", { route, actor: depot, sequence: 2 });
    expect(await query("route_stop")).toHaveLength(2);
  });
});

describe("the rules on transformations and conversions", () => {
  it("transformation_line_unique and transformation_line_holder", async () => {
    const { actor, held, bolt, create, query } = await world();
    const plant = await actor("Plant");
    const depot = await actor("Depot");
    const type = await create("transformation_type", { name: { en: "Assembly" } });
    const assembly = await create("transformation", { name: "Assemble", type, holder: plant });
    const own = await held(plant, bolt);
    const foreign = await held(depot, bolt);
    await create("transformation_line", { transformation: assembly, held_item: own, role: "consumed" });
    await expect(create("transformation_line", { transformation: assembly, held_item: own, role: "consumed" })).rejects.toMatchObject(refusedBy("transformation_line_unique"));
    await create("transformation_line", { transformation: assembly, held_item: own, role: "produced" });
    await expect(create("transformation_line", { transformation: assembly, held_item: foreign, role: "consumed" })).rejects.toMatchObject(refusedBy("transformation_line_holder"));
    expect(await query("transformation_line")).toHaveLength(2);
  });

  it("conversion_unique, conversion_distinct_held_items, conversion_same_holder and conversion_item_domain", async () => {
    const { actor, held, bolt, nut, euro, create, query } = await world();
    const plant = await actor("Plant");
    const depot = await actor("Depot");
    const boltAtPlant = await held(plant, bolt);
    const nutAtPlant = await held(plant, nut);
    await create("conversion", { from_held_item: boltAtPlant, to_held_item: nutAtPlant });
    await expect(create("conversion", { from_held_item: boltAtPlant, to_held_item: nutAtPlant })).rejects.toMatchObject(refusedBy("conversion_unique"));
    await create("conversion", { from_held_item: nutAtPlant, to_held_item: boltAtPlant });
    await expect(create("conversion", { from_held_item: boltAtPlant, to_held_item: boltAtPlant })).rejects.toMatchObject(refusedBy("conversion_distinct_held_items"));
    await expect(create("conversion", { from_held_item: boltAtPlant, to_held_item: await held(depot, nut) })).rejects.toMatchObject(refusedBy("conversion_same_holder"));
    const both = await create("actor_type", { name: { en: "Both" }, domains: ["physical", "financial"] });
    const hub = await actor("Hub", undefined, both);
    await expect(create("conversion", { from_held_item: await held(hub, bolt), to_held_item: await held(hub, euro) })).rejects.toMatchObject(refusedBy("conversion_item_domain"));
    expect(await query("conversion")).toHaveLength(2);
  });
});

describe("scopes", () => {
  it("names actors and scopes once in the dataset", async () => {
    const { actor, create } = await world();
    await create("scope", { name: { en: "East" } });
    await expect(create("scope", { name: { en: "East" } })).rejects.toMatchObject(refusedBy("name_scope"));
    await actor("Plant");
    await expect(actor("Plant")).rejects.toMatchObject(refusedBy("name_scope"));
  });

  it("gives every scope a type", async () => {
    const { createRaw } = await world();
    await expect(createRaw("scope", { name: { en: "East" } })).rejects.toThrow(/"type" is mandatory/);
  });
});

describe("the defaults declared on the schemas", () => {
  it("gives a transformation no default name, below the actions too", async () => {
    const { actor, create } = await world();
    const type = await create("transformation_type", { name: { en: "Assembly" } });
    await expect(create("transformation", { holder: await actor("Plant"), type })).rejects.toThrow(/"name" is mandatory/);
  });

  it("gives an actor no scope unless one is given", async () => {
    const { site, createRaw, query } = await world();
    const id = await createRaw("actor", { name: "Plant", type: site });
    expect((await query("actor", { id }))[0].scope ?? null).toBeNull();
  });
});
