import { describe, expect, it } from "vitest";
import { setupActions } from "./actions-helpers.js";

/**
 * Holders: actors and routes hold items and transform them (`docs/spec/flow-model.md`, Holder,
 * Route and Missing Route), through the actions and, for the rules, below them.
 */

const refusedBy = (rule: string) => ({ code: "rule_violation", details: { rule } });

/** A plant, a depot and a shop, and a truck route Plant, Depot that carries goods and energy. */
async function world() {
  const setup = await setupActions();
  const { run } = setup;
  await run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
  await run("scflow/create_item_type", { name: "Part", domain: "physical" });
  await run("scflow/create_item_type", { name: "Hours", domain: "service" });
  await run("scflow/create_item_type", { name: "Money", domain: "financial" });
  await run("scflow/create_route_type", { name: "Road", domains: ["physical", "service"] });
  await run("scflow/create_transformation_type", { name: "Trip" });
  const plant = await run("scflow/create_actor", { name: "Plant", type: "Site" });
  const depot = await run("scflow/create_actor", { name: "Depot", type: "Site" });
  const shop = await run("scflow/create_actor", { name: "Shop", type: "Site" });
  await run("scflow/create_item", { name: "Pallet", type: "Part" });
  await run("scflow/create_item", { name: "Driving", type: "Hours" });
  await run("scflow/create_item", { name: "Euro", type: "Money" });
  const truck = await run("scflow/create_route", { name: "Truck", route_type: "Road" });
  await run("scflow/add_route_stop", { route: "Truck", actor: "Plant" });
  await run("scflow/add_route_stop", { route: "Truck", actor: "Depot", lead_time: "P1D" });
  return { ...setup, plant, depot, shop, truck };
}

describe("a route as a holder", () => {
  it("has one or more domains, and holds items in them only", async () => {
    const { run, query, truck } = await world();
    expect((await query("route_type"))[0]).toMatchObject({ domains: ["physical", "service"] });
    const held = await run("scflow/hold_item", { holder: "Truck", item: "Driving" });
    expect(held).toMatchObject({ holder: truck.id, name: "" });
    await run("scflow/hold_item", { holder: "Truck", item: "Pallet" });
    await expect(run("scflow/hold_item", { holder: "Truck", item: "Euro" })).rejects.toMatchObject(refusedBy("held_item_domain"));
    await expect(run("scflow/hold_item", { holder: "Plant", item: "Driving" })).rejects.toMatchObject(refusedBy("held_item_domain"));
  });

  it("refuses a change of the domains of its route type when a held item no longer fits", async () => {
    const { run, query, update } = await world();
    await run("scflow/hold_item", { holder: "Truck", item: "Driving" });
    const [road] = await query("route_type");
    await expect(update("route_type", road.id, { domains: ["physical"] })).rejects.toMatchObject(refusedBy("held_item_domain"));
  });

  it("shares the name space of the actors", async () => {
    const { run } = await world();
    await expect(run("scflow/create_route", { name: "Plant", route_type: "Road" })).rejects.toMatchObject(refusedBy("name_scope"));
  });

  it("is deleted with its held items and transformations on cascade only", async () => {
    const { run, query } = await world();
    await run("scflow/define_process", { holder: "Truck", transformation_type: "Trip", name: "Drive", consumed_items: ["Driving"] });
    await run("scflow/create_flow", { source: "Truck", destination: "Depot", item: "Pallet" });
    await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Pallet", source_name: "direct", route: "Truck" });
    await expect(run("scflow/delete_route", { id: "Truck" })).rejects.toThrow(/carries 2 flow/);
    await run("scflow/delete_route", { id: "Truck", cascade: true });
    expect(await query("transformation")).toHaveLength(0);
    expect(await query("held_item", { "item.name": "Driving" })).toHaveLength(0);
    const flows = await query("flow");
    expect(flows).toHaveLength(1);
    expect(flows[0].route).toBeNull();
  });
});

describe("a flow with an end held by a route", () => {
  it("takes that route, and is loaded or unloaded at a stop", async () => {
    const { run, truck } = await world();
    const unloaded = await run("scflow/create_flow", { source: "Truck", destination: "Depot", item: "Pallet" });
    expect(unloaded).toMatchObject({ route: truck.id });
    const loaded = await run("scflow/create_flow", { source: "Plant", destination: "Truck", item: "Pallet" });
    expect(loaded).toMatchObject({ route: truck.id });
    await expect(run("scflow/create_flow", { source: "Truck", destination: "Shop", item: "Pallet" })).rejects.toMatchObject(refusedBy("route_stops_hold_flow_destination"));
    await expect(run("scflow/create_flow", { source: "Shop", destination: "Truck", item: "Pallet" })).rejects.toMatchObject(refusedBy("route_stops_hold_flow_source"));
  });

  it("cannot leave the route, travel on another one, or stay inside the route", async () => {
    const { run } = await world();
    const flow = await run("scflow/create_flow", { source: "Truck", destination: "Depot", item: "Pallet" });
    await expect(run("scflow/set_flow_route", { id: flow.id, route: null })).rejects.toMatchObject(refusedBy("flow_route_source"));
    await run("scflow/create_route", { name: "Van", route_type: "Road" });
    await run("scflow/add_route_stop", { route: "Van", actor: "Depot" });
    await expect(run("scflow/set_flow_route", { id: flow.id, route: "Van" })).rejects.toMatchObject(refusedBy("flow_route_source"));
    await expect(run("scflow/create_flow", { source: "Truck", destination: "Truck", item: "Pallet", destination_name: "bis" })).rejects.toMatchObject({ code: "rule_violation" });
  });

  it("has no lead time on the route", async () => {
    const { run } = await world();
    const flow = await run("scflow/create_flow", { source: "Truck", destination: "Depot", item: "Pallet" });
    const route = await run("scflow/inspect_route", { id: "Truck" });
    expect(route.lead_times).toEqual([expect.objectContaining({ id: flow.id, lead_time: null })]);
  });
});

describe("a transformation of a route", () => {
  it("references the items of the route and of the actors of its stops", async () => {
    const { run, query } = await world();
    const pallet = await run("scflow/hold_item", { holder: "Plant", item: "Pallet" });
    const elsewhere = await run("scflow/hold_item", { holder: "Shop", item: "Pallet" });
    await run("scflow/define_process", { holder: "Truck", transformation_type: "Trip", name: "Drive", consumed_items: ["Driving"] });
    await run("scflow/connect_transformation_line", { transformation: "Drive", held_item: pallet.id, role: "consumed" });
    expect(await query("transformation_line")).toHaveLength(2);
    await expect(run("scflow/connect_transformation_line", { transformation: "Drive", held_item: elsewhere.id, role: "produced" })).rejects.toMatchObject(refusedBy("transformation_line_holder"));
    const [stop] = await query("route_stop", { "actor.name": "Plant" });
    await expect(run("scflow/remove_route_stop", { id: stop.id })).rejects.toMatchObject(refusedBy("transformation_line_holder"));
  });

  it("keeps a transformation of an actor to the items of its actor", async () => {
    const { run } = await world();
    const elsewhere = await run("scflow/hold_item", { holder: "Depot", item: "Pallet" });
    await run("scflow/create_transformation", { holder: "Plant", type: "Trip", name: "Assembly" });
    await expect(run("scflow/connect_transformation_line", { transformation: "Assembly", held_item: elsewhere.id, role: "consumed" })).rejects.toMatchObject(refusedBy("transformation_line_holder"));
  });
});

describe("a flow between actors without a route", () => {
  it("is accepted and listed; a flow inside one actor is not", async () => {
    const { run, plant, depot } = await world();
    const missing = await run("scflow/create_flow", { source: "Plant", destination: "Depot", item: "Pallet" });
    await run("scflow/create_flow", { source: "Plant", destination: "Plant", item: "Pallet", destination_name: "quarantine" });
    await run("scflow/create_flow", { source: "Truck", destination: "Depot", item: "Pallet" });
    const result = await run("scflow/inspect_missing_routes", {});
    expect(result.complete).toBe(false);
    expect(result.flows).toEqual([
      expect.objectContaining({ id: missing.id, from: expect.stringContaining("Plant"), to: expect.stringContaining("Depot"), item: "Pallet" }),
    ]);
    expect((await run("scflow/inspect_missing_routes", { actor: "Shop" })).flows).toEqual([]);
    expect(plant.id).not.toBe(depot.id);
  });
});
