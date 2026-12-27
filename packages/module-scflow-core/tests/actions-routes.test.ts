import { describe, expect, it } from "vitest";
import { setupActions } from "./actions-helpers.js";

/**
 * Routes of flows: the schemas `route_type`, `route` and `route_stop`, the route of a flow, their rules
 * and their actions (`docs/spec/flow-model.md`, Route).
 */

const refusedBy = (rule: string) => ({ code: "rule_violation", details: { rule } });

/** Four physical sites, a physical and an information item, a road and an EDI route type. */
async function world() {
  const setup = await setupActions();
  const { run } = setup;
  await run("scflow/create_actor_type", { name: "Site", domains: ["physical", "information"] });
  await run("scflow/create_item_type", { name: "Part", domain: "physical" });
  await run("scflow/create_item_type", { name: "Message", domain: "information" });
  const plant = await run("scflow/create_actor", { name: "Plant", type: "Site" });
  const depot = await run("scflow/create_actor", { name: "Depot", type: "Site" });
  const shop = await run("scflow/create_actor", { name: "Shop", type: "Site" });
  const hub = await run("scflow/create_actor", { name: "Hub", type: "Site" });
  await run("scflow/create_item", { name: "Bolt", type: "Part" });
  await run("scflow/create_item", { name: "Nut", type: "Part" });
  await run("scflow/create_item", { name: "Order", type: "Message" });
  await run("scflow/create_route_type", { name: "Road", domains: ["physical"] });
  await run("scflow/create_route_type", { name: "EDI", domains: ["information"] });
  return { ...setup, plant, depot, shop, hub };
}

/** A weekly round trip Plant, Depot, Shop, Plant on the road. */
async function roundTrip() {
  const ctx = await world();
  const { run } = ctx;
  const route = await run("scflow/create_route", { name: "Milk run", route_type: "Road", schedule: "every Monday" });
  await run("scflow/add_route_stop", { route: "Milk run", actor: "Plant" });
  await run("scflow/add_route_stop", { route: "Milk run", actor: "Depot", time: "P1D" });
  await run("scflow/add_route_stop", { route: "Milk run", actor: "Shop", time: "P1DT6H" });
  await run("scflow/add_route_stop", { route: "Milk run", actor: "Plant", time: "P2DT8H" });
  return { ...ctx, route };
}

describe("route types and routes", () => {
  it("creates a route type with one domain, and a one-way route of that route type with no stop", async () => {
    const { run, query } = await world();
    const routeType = (await query("route_type", { "name.en": "Road" }))[0];
    expect(routeType).toMatchObject({ domains: ["physical"] });

    const route = await run("scflow/create_route", { name: "Shuttle", route_type: "Road", schedule: "daily" });
    expect(route).toEqual({
      id: expect.any(String),
      name: "Shuttle",
      route_type: routeType.id,
      bidirectional: false,
      schedule: { en: "daily" },
      stops: [],
      flows: [],
    });
  });

  it("refuses a route without a route type", async () => {
    const { run } = await world();
    await expect(run("scflow/create_route", { name: "Shuttle" })).rejects.toThrow(/route_type/);
  });

  it("orders the stops, lets an actor have several, and inserts a stop at a position", async () => {
    const { run, plant, depot, shop, hub } = await roundTrip();
    const stop = await run("scflow/add_route_stop", { route: "Milk run", actor: "Hub", sequence: 2, time: "PT3H" });
    expect(stop).toMatchObject({ actor: hub.id, sequence: 2, time: "PT3H" });

    const { stops } = await run("scflow/inspect_route", { id: "Milk run" });
    expect(stops.map((s: { actor: string }) => s.actor)).toEqual([plant.id, hub.id, depot.id, shop.id, plant.id]);
    expect(stops.map((s: { sequence: number }) => s.sequence)).toEqual([1, 2, 3, 4, 5]);
  });

  it("refuses a sequence beyond the end, and two stops of a route with one sequence", async () => {
    const { run, create, route, plant } = await roundTrip();
    await expect(run("scflow/add_route_stop", { route: "Milk run", actor: "Hub", sequence: 6 })).rejects.toThrow(/beyond/);
    await expect(create("route_stop", { route: route.id, actor: plant.id, sequence: 2 })).rejects.toMatchObject(
      refusedBy("route_stop_sequence_unique"),
    );
  });

  it("refuses a time that is not an ISO 8601 duration without years nor months", async () => {
    const { run } = await roundTrip();
    for (const time of ["2 days", "P1M"]) {
      await expect(run("scflow/add_route_stop", { route: "Milk run", actor: "Hub", time })).rejects.toThrow(/time/);
    }
  });

  it("refuses times that go backwards along the stops", async () => {
    const { run, query } = await roundTrip();
    await expect(run("scflow/add_route_stop", { route: "Milk run", actor: "Hub", sequence: 2, time: "P3D" })).rejects.toThrow(/route_times_increase/);
    expect(await query("route_stop")).toHaveLength(4);
    const { stops } = await run("scflow/inspect_route", { id: "Milk run" });
    await expect(run("scflow/update_route_stop", { id: stops[2].id, time: "PT1H" })).rejects.toThrow(/route_times_increase/);
    await expect(run("scflow/update_route_stop", { id: stops[2].id, sequence: 2 })).rejects.toThrow(/route_times_increase/);
    await run("scflow/update_route_stop", { id: stops[1].id, reverse_time: "PT5H" });
    await expect(run("scflow/update_route_stop", { id: stops[2].id, reverse_time: "PT6H" })).rejects.toThrow(/route_times_increase/);
  });
});

describe("the route of a flow", () => {
  it("is never created with a flow, and is given by create_flow or set_flow_route", async () => {
    const { run, query, route } = await roundTrip();
    const plain = await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt" });
    expect(plain).not.toHaveProperty("route");
    expect(await query("route")).toHaveLength(1);

    expect(await run("scflow/set_flow_route", { id: plain.id, route: "Milk run" })).toMatchObject({ route: route.id });
    const other = await run("scflow/create_flow", { source: "Depot", destination: "Shop", item: "Nut", route: "Milk run" });
    expect(other).toMatchObject({ route: route.id });
    expect((await run("scflow/inspect_route", { id: "Milk run" })).flows).toEqual([plain.id, other.id]);

    expect(await run("scflow/set_flow_route", { id: plain.id, route: null })).not.toHaveProperty("route");
  });

  it("needs the source and the destination among the stops of the route", async () => {
    const { run, query } = await roundTrip();
    await expect(run("scflow/create_flow", { source: "Plant", destination: "Hub", item: "Bolt", route: "Milk run" })).rejects.toMatchObject(
      refusedBy("route_stops_hold_flow_destination"),
    );
    expect(await query("flow")).toHaveLength(0);
  });

  it("needs a stop of the source before a stop of the destination on a one-way route", async () => {
    const { run } = await roundTrip();
    await expect(run("scflow/create_flow", { source: "Shop", destination: "Plant", item: "Bolt", route: "Milk run" })).resolves.toBeDefined();
    await expect(run("scflow/create_flow", { source: "Depot", destination: "Plant", item: "Bolt", route: "Milk run" })).resolves.toBeDefined();
    await expect(run("scflow/create_flow", { source: "Shop", destination: "Depot", item: "Bolt", route: "Milk run" })).rejects.toThrow(/route_serves_flow/);
  });

  it("serves a bidirectional flow when the stops hold both directions, or when the route is bidirectional", async () => {
    const { run } = await roundTrip();
    // Plant, Depot, ..., Plant serves Depot to Plant too.
    await expect(run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt", bidirectional: true, route: "Milk run" })).resolves.toBeDefined();
    await expect(run("scflow/create_flow", { source: "Depot", destination: "Shop", item: "Bolt", bidirectional: true, route: "Milk run" })).rejects.toThrow(
      /route_serves_flow/,
    );
    await run("scflow/update_route", { id: "Milk run", bidirectional: true });
    await expect(run("scflow/create_flow", { source: "Shop", destination: "Depot", item: "Bolt", bidirectional: true, route: "Milk run" })).resolves.toBeDefined();
  });

  it("refuses to make a flow bidirectional, or its route one-way, when the other direction is not served", async () => {
    const { run } = await roundTrip();
    const flow = await run("scflow/create_flow", { source: "Depot", destination: "Shop", item: "Bolt", route: "Milk run" });
    await expect(run("scflow/update_flow", { id: flow.id, bidirectional: true })).rejects.toThrow(/route_serves_flow/);

    await run("scflow/update_route", { id: "Milk run", bidirectional: true });
    await run("scflow/update_flow", { id: flow.id, bidirectional: true });
    await expect(run("scflow/update_route", { id: "Milk run", bidirectional: false })).rejects.toThrow(/route_serves_flow/);
  });

  it("carries items of the domain of the route type only", async () => {
    const { run } = await roundTrip();
    await expect(run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Order", route: "Milk run" })).rejects.toMatchObject(
      refusedBy("route_item_domain"),
    );
    await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt", route: "Milk run" });
    await expect(run("scflow/update_route", { id: "Milk run", route_type: "EDI" })).rejects.toMatchObject(refusedBy("route_item_domain"));
  });
});

describe("moving and removing stops", () => {
  it("moves a stop, keeps the others in order, and refuses a move after which a flow is no longer served", async () => {
    const { run, plant, depot, shop } = await roundTrip();
    const { stops } = await run("scflow/inspect_route", { id: "Milk run" });
    const [, depotStop, shopStop] = stops;

    const moved = await run("scflow/update_route_stop", { id: shopStop.id, sequence: 2, time: "PT5H" });
    expect(moved).toMatchObject({ sequence: 2, time: "PT5H" });
    let order = (await run("scflow/inspect_route", { id: "Milk run" })).stops.map((s: { actor: string }) => s.actor);
    expect(order).toEqual([plant.id, shop.id, depot.id, plant.id]);

    await run("scflow/create_flow", { source: "Shop", destination: "Depot", item: "Bolt", route: "Milk run" });
    await expect(run("scflow/update_route_stop", { id: depotStop.id, sequence: 2 })).rejects.toThrow(/route_serves_flow/);
    order = (await run("scflow/inspect_route", { id: "Milk run" })).stops.map((s: { actor: string }) => s.actor);
    expect(order).toEqual([plant.id, shop.id, depot.id, plant.id]);
  });

  it("removes a stop without flow and renumbers, and refuses to remove a stop a flow needs", async () => {
    const { run } = await roundTrip();
    await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt", route: "Milk run" });
    const { stops } = await run("scflow/inspect_route", { id: "Milk run" });

    await expect(run("scflow/remove_route_stop", { id: stops[1].id })).rejects.toMatchObject(refusedBy("route_stops_hold_flow_destination"));
    await run("scflow/remove_route_stop", { id: stops[2].id });
    const after = (await run("scflow/inspect_route", { id: "Milk run" })).stops;
    expect(after.map((s: { sequence: number }) => s.sequence)).toEqual([1, 2, 3]);
  });
});

describe("scflow/inspect_route", () => {
  it("derives the lead time of each flow, both ways for a bidirectional flow, and lists the stops without flow", async () => {
    const { run, route, plant, shop } = await roundTrip();
    await run("scflow/add_route_stop", { route: "Milk run", actor: "Hub", time: "P2DT9H" });
    const out = await run("scflow/create_flow", { source: "Plant", destination: "Shop", item: "Bolt", route: "Milk run" });
    const both = await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt", bidirectional: true, route: "Milk run" });

    const inspected = await run("scflow/inspect_route", { id: "Milk run" });
    expect(inspected).toMatchObject({ id: route.id, domains: ["physical"], bidirectional: false, schedule: { en: "every Monday" } });
    expect(inspected.lead_times).toEqual([
      { id: out.id, source: plant.id, destination: shop.id, bidirectional: false, item: expect.any(String), lead_time: "P1DT6H" },
      { id: both.id, source: plant.id, destination: both.destination, bidirectional: true, item: expect.any(String), lead_time: "P1D", reverse_lead_time: "P1DT8H" },
    ]);
    expect(inspected.stops_without_flow).toEqual([inspected.stops[4].id]);
  });

  it("uses the reverse times on a bidirectional route, and gives null when a stop has no time", async () => {
    const { run } = await world();
    await run("scflow/create_route", { name: "Shuttle", route_type: "Road", bidirectional: true });
    await run("scflow/add_route_stop", { route: "Shuttle", actor: "Plant" });
    await run("scflow/add_route_stop", { route: "Shuttle", actor: "Depot", time: "PT4H", reverse_time: "PT1H" });
    await run("scflow/add_route_stop", { route: "Shuttle", actor: "Shop" });
    const [first] = (await run("scflow/inspect_route", { id: "Shuttle" })).stops;
    await run("scflow/update_route_stop", { id: first.id, reverse_time: "PT6H" });
    await run("scflow/create_flow", { source: "Depot", destination: "Plant", item: "Bolt", route: "Shuttle" });
    await run("scflow/create_flow", { source: "Plant", destination: "Shop", item: "Bolt", route: "Shuttle" });

    const { lead_times } = await run("scflow/inspect_route", { id: "Shuttle" });
    expect(lead_times.map((flow: { lead_time: string | null }) => flow.lead_time)).toEqual(["PT5H", null]);
  });
});

describe("scflow/create_route_from_flows", () => {
  it("creates a route with two stops for flows that share their ends, and makes them travel on it", async () => {
    const { run, plant, depot } = await world();
    const bolts = await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt" });
    const nuts = await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Nut", bidirectional: true });

    const route = await run("scflow/create_route_from_flows", { flows: [bolts.id, nuts.id], route_type: "Road", name: "Truck", time: "P2D", reverse_time: "P3D" });
    expect(route).toMatchObject({ name: "Truck", bidirectional: true, flows: [bolts.id, nuts.id] });
    expect(route.stops).toMatchObject([
      { actor: plant.id, sequence: 1, reverse_time: "P3D" },
      { actor: depot.id, sequence: 2, time: "P2D" },
    ]);
  });

  it("refuses flows with other ends, a flow already on a route, and items outside the domain of the route type", async () => {
    const { run, query } = await world();
    const a = await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt" });
    const b = await run("scflow/create_flow", { source: "Depot", destination: "Plant", item: "Bolt" });
    await expect(run("scflow/create_route_from_flows", { flows: [a.id, b.id], route_type: "Road", name: "Truck" })).rejects.toThrow(/share/);
    await expect(run("scflow/create_route_from_flows", { flows: [a.id], route_type: "EDI", name: "Wire" })).rejects.toMatchObject(
      refusedBy("route_item_domain"),
    );
    expect(await query("route")).toHaveLength(0);

    await run("scflow/create_route_from_flows", { flows: [a.id], route_type: "Road", name: "Truck" });
    await expect(run("scflow/create_route_from_flows", { flows: [a.id], route_type: "Road", name: "Van" })).rejects.toThrow(/already/);
  });
});

describe("the loading and unloading stops of a flow", () => {
  /** A one-way route Plant, Depot, Plant, Depot, and a flow from Plant to Depot on it. */
  async function twice() {
    const ctx = await world();
    const { run } = ctx;
    await run("scflow/create_route", { name: "Loop", route_type: "Road" });
    for (const [actor, time] of [["Plant", "PT0S"], ["Depot", "PT1H"], ["Plant", "PT3H"], ["Depot", "PT7H"]]) {
      await run("scflow/add_route_stop", { route: "Loop", actor, time });
    }
    const { stops } = await run("scflow/inspect_route", { id: "Loop" });
    const flow = await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt", route: "Loop", loading_stop: stops[2].id });
    return { ...ctx, stops, flow };
  }

  it("are named by create_flow and set_flow_route, and give the lead time", async () => {
    const { run, stops, flow } = await twice();
    expect(flow).toMatchObject({ loading_stop: stops[2].id });
    expect((await run("scflow/inspect_route", { id: "Loop" })).lead_times).toEqual([
      expect.objectContaining({ loading_stop: stops[2].id, lead_time: "PT4H" }),
    ]);

    const changed = await run("scflow/set_flow_route", { id: flow.id, route: "Loop", unloading_stop: stops[3].id });
    expect(changed).toMatchObject({ unloading_stop: stops[3].id });
    expect(changed).not.toHaveProperty("loading_stop");
    expect((await run("scflow/inspect_route", { id: "Loop" })).lead_times[0].lead_time).toBe("PT7H");
  });

  it("are stops of the route of the flow at its ends, in the order the route serves", async () => {
    const { run, stops, flow } = await twice();
    await expect(run("scflow/set_flow_route", { id: flow.id, route: "Loop", loading_stop: stops[1].id })).rejects.toMatchObject(refusedBy("flow_loading_stop"));
    await expect(run("scflow/set_flow_route", { id: flow.id, route: "Loop", unloading_stop: stops[0].id })).rejects.toMatchObject(refusedBy("flow_unloading_stop"));
    await expect(run("scflow/set_flow_route", { id: flow.id, route: "Loop", loading_stop: stops[2].id, unloading_stop: stops[1].id })).rejects.toThrow(
      /route_serves_flow/,
    );
  });

  it("cannot be removed while a flow names them, and are cleared with the route", async () => {
    const { run, query, stops, flow } = await twice();
    await expect(run("scflow/remove_route_stop", { id: stops[2].id })).rejects.toThrow(/flow_loading_stop/);
    await run("scflow/delete_route", { id: "Loop", cascade: true });
    expect((await query("flow", { id: flow.id }))[0].loading_stop).toBeFalsy();
  });
});

describe("the missing routes", () => {
  /** Flows Plant -> Depot (two, and one message back) and Shop -> Hub. */
  async function network() {
    const ctx = await world();
    const { run } = ctx;
    const bolt = await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt" });
    const nut = await run("scflow/create_flow", { source: "Depot", destination: "Plant", item: "Nut" });
    const order = await run("scflow/create_flow", { source: "Depot", destination: "Plant", item: "Order" });
    const other = await run("scflow/create_flow", { source: "Shop", destination: "Hub", item: "Bolt" });
    return { ...ctx, bolt, nut, order, other };
  }

  it("are previewed without writing: one per pair of actors and domain, bidirectional when flows go both ways", async () => {
    const { run, query, bolt, nut, order, other } = await network();
    const plan = await run("scflow/preview_missing_routes", {});
    expect(plan.routes).toEqual([
      expect.objectContaining({ name: "Plant – Depot (Road)", domain: "physical", bidirectional: true, flows: [bolt.id, nut.id] }),
      expect.objectContaining({ name: "Depot – Plant (EDI)", domain: "information", bidirectional: false, flows: [order.id] }),
      expect.objectContaining({ name: "Shop – Hub (Road)", domain: "physical", bidirectional: false, flows: [other.id] }),
    ]);
    expect(plan).toMatchObject({ reused: [], unresolved: [] });
    expect(await query("route")).toHaveLength(0);
  });

  it("are created in one undo step, with two stops each", async () => {
    const { run, query, dataset } = await network();
    const { result, delta } = await dataset.run("scflow/create_missing_routes", {});
    expect((result as { routes: { id: string }[] }).routes.map((route) => route.id)).toHaveLength(3);
    expect(await query("route_stop")).toHaveLength(6);
    expect((await run("scflow/inspect_missing_routes", {})).complete).toBe(true);
    await dataset.begin("undo");
    await dataset.revert(delta!);
    await dataset.commit();
    expect(await query("route")).toHaveLength(0);
  });

  it("reuses a route that serves the flow, and does not modify it", async () => {
    const { run, query, bolt } = await network();
    await run("scflow/create_route", { name: "Milk run", route_type: "Road" });
    await run("scflow/add_route_stop", { route: "Milk run", actor: "Plant" });
    await run("scflow/add_route_stop", { route: "Milk run", actor: "Depot" });
    const done = await run("scflow/create_missing_routes", { actor: "Depot" });
    expect(done.reused).toEqual([expect.objectContaining({ flows: [bolt.id] })]);
    expect(done.routes).toHaveLength(2);
    expect((await query("route", { name: "Milk run" }))[0].bidirectional).toBe(false);
    expect(await query("route")).toHaveLength(3);
  });

  it("lists as unresolved the flows of a domain with no single route type", async () => {
    const { run, order } = await network();
    await run("scflow/create_route_type", { name: "Fax", domains: ["information"] });
    const plan = await run("scflow/preview_missing_routes", {});
    expect(plan.unresolved).toEqual([expect.objectContaining({ domain: "information", flows: [order.id] })]);
    const chosen = await run("scflow/preview_missing_routes", { route_types: { information: "Fax" } });
    expect(chosen.unresolved).toEqual([]);
    await expect(run("scflow/preview_missing_routes", { route_types: { physical: "Fax" } })).rejects.toThrow(/physical/);
  });
});

describe("deleting routes, route types and actors", () => {
  it("refuses to delete a route with flows unless cascade, which keeps the flows on no route", async () => {
    const { run, query } = await roundTrip();
    const flow = await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Bolt", route: "Milk run" });
    await expect(run("scflow/delete_route", { id: "Milk run" })).rejects.toThrow(/cascade/);

    await run("scflow/delete_route", { id: "Milk run", cascade: true });
    expect(await query("route")).toHaveLength(0);
    expect(await query("route_stop")).toHaveLength(0);
    expect((await query("flow", { id: flow.id }))[0].route).toBeFalsy();
  });

  it("deletes the routes of a route type with cascade", async () => {
    const { run, query } = await roundTrip();
    await expect(run("scflow/delete_route_type", { id: "Road" })).rejects.toMatchObject({ code: "constraint_violation" });
    await run("scflow/delete_route_type", { id: "Road", cascade: true });
    expect(await query("route")).toHaveLength(0);
  });

  it("deletes the stops of an actor with it, and the next action on the stops closes the gap", async () => {
    const { run, query } = await roundTrip();
    const impact = await run("scflow/inspect_delete_impact", { targets: [{ schema: "actor", ref: "Plant" }] });
    expect(impact.cascaded.routeStops).toBe(2);
    expect(impact.counts).toMatchObject({ routeStops: 2, total: 2 });

    await expect(run("scflow/delete_actor", { id: "Depot" })).rejects.toMatchObject({ code: "constraint_violation" });
    await run("scflow/delete_actor", { id: "Depot", cascade: true });
    expect(await query("route_stop")).toHaveLength(3);

    await run("scflow/add_route_stop", { route: "Milk run", actor: "Hub" });
    const { stops } = await run("scflow/inspect_route", { id: "Milk run" });
    expect(stops.map((s: { sequence: number }) => s.sequence)).toEqual([1, 2, 3, 4]);
  });
});
