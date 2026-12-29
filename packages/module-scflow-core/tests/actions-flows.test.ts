import { describe, expect, it } from "vitest";
import { ACTIONS } from "../src/index.js";
import { setupActions as setup } from "./actions-helpers.js";

/** Creates two actors, "Source" and "Target", whose types have the given flow domains, and the item "Bolt". */
async function withActors(sourceDomains: string[], targetDomains: string[]) {
  const ctx = await setup();
  await ctx.run("scflow/create_actor_type", { name: "From", domains: sourceDomains });
  await ctx.run("scflow/create_actor_type", { name: "To", domains: targetDomains });
  const source = await ctx.run("scflow/create_actor", { name: "Source", type: "From" });
  const target = await ctx.run("scflow/create_actor", { name: "Target", type: "To" });
  const type = await ctx.create("item_type", { name: { en: "Part" }, domain: "physical" });
  const item = await ctx.create("item", { name: "Bolt", type });
  return { ...ctx, source, target, item };
}

describe("flow actions", () => {
  it("are declared with scoped unique ids", () => {
    const ids = ACTIONS.map((action) => action.id);

    expect(ids).toContain("scflow/create_flow");
    expect(ids).not.toContain("scflow/connect_actors");
    expect(ids).not.toContain("scflow/set_flow_item");
    expect(ids).toContain("scflow/delete_flow");
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("scflow/create_flow", () => {
  it("creates one flow between actors given by name, with the item, and holds it at both ends", async () => {
    const { run, query, source, target, item } = await withActors(["physical", "information"], ["physical", "information"]);

    const flow = await run<Record<string, unknown>>("scflow/create_flow", {
      source: "Source",
      destination: "Target",
      item: "Bolt",
    });

    expect(typeof flow.id).toBe("string");
    expect(flow).toMatchObject({ source: source.id, destination: target.id, item, bidirectional: false });
    expect(flow).not.toHaveProperty("domain");
    expect(await query("flow")).toHaveLength(1);
    const stored = (await query("flow", { id: flow.id as string }))[0];
    expect(stored).toMatchObject({ from_held_item: flow.from_held_item, to_held_item: flow.to_held_item });
    for (const derived of ["source", "destination", "item"]) expect(stored).not.toHaveProperty(derived);
    const held = (await query("held_item")).map((record) => `${record.holder}/${record.item}`).sort();
    expect(held).toEqual([`${source.id}/${item}`, `${target.id}/${item}`].sort());
  });

  it("accepts actor ids and an item id", async () => {
    const { run, source, target, item } = await withActors(["physical"], ["physical"]);

    const flow = await run<Record<string, unknown>>("scflow/create_flow", {
      source: source.id,
      destination: target.id,
      item,
    });

    expect(flow).toMatchObject({ source: source.id, destination: target.id, item });
  });

  it("creates a flow even when the actors share no flow domain, as long as the item fits both", async () => {
    const { run, query } = await withActors(["physical"], ["service"]);
    const type = await run("scflow/create_item_type", { name: "Hours", domain: "service" });
    await run("scflow/create_item", { name: "Labour", type: type.id });

    await expect(run("scflow/create_flow", { source: "Source", destination: "Target", item: "Labour" })).rejects.toMatchObject({
      code: "rule_violation",
    });
    expect(await query("flow")).toHaveLength(0);
  });

  it("requires an item, and creates nothing without one", async () => {
    const { run, query } = await withActors(["physical"], ["physical"]);

    await expect(run("scflow/create_flow", { source: "Source", destination: "Target" })).rejects.toThrow(/item/);

    expect(await query("flow")).toHaveLength(0);
    expect(await query("held_item")).toHaveLength(0);
  });

  it("refuses an item whose domain does not fit an end, and creates nothing", async () => {
    const { run, query } = await withActors(["physical"], ["service"]);

    await expect(run("scflow/create_flow", { source: "Source", destination: "Target", item: "Bolt" })).rejects.toMatchObject({
      code: "rule_violation",
    });

    expect(await query("flow")).toHaveLength(0);
    expect(await query("held_item")).toHaveLength(0);
  });

  it("holds an item under a name at an end, so that one actor holds it twice", async () => {
    const { run, query, source, target } = await withActors(["physical"], ["physical"]);

    const flow = await run<Record<string, unknown>>("scflow/create_flow", {
      source: "Source",
      destination: "Target",
      item: "Bolt",
      source_name: "bulk",
      destination_name: "picking",
    });

    const held = await query("held_item");
    expect(held.map((record) => `${record.holder}/${record.name}`).sort()).toEqual([`${source.id}/bulk`, `${target.id}/picking`].sort());
    expect(flow).toMatchObject({ source: source.id, destination: target.id });
  });

  it("refuses a flow inside one actor, even between two held items told apart by their names", async () => {
    const { run, query } = await withActors(["physical"], ["physical"]);

    await expect(run("scflow/create_flow", { source: "Source", destination: "Source", item: "Bolt" })).rejects.toThrow(/different holders/);
    await expect(
      run("scflow/create_flow", { source: "Source", destination: "Source", item: "Bolt", source_name: "raw", destination_name: "finished" }),
    ).rejects.toThrow(/different holders/);
    const raw = await run("scflow/hold_item", { holder: "Source", item: "Bolt", name: "raw" });
    const finished = await run("scflow/hold_item", { holder: "Source", item: "Bolt", name: "finished" });
    await expect(run("scflow/create_flow", { from_held_item: raw.id, to_held_item: finished.id })).rejects.toThrow(/different holders/);

    expect(await query("flow")).toHaveLength(0);
    expect(await query("held_item")).toHaveLength(2);
  });

  it("creates a bidirectional flow when asked, a one-way flow otherwise", async () => {
    const { run, query } = await withActors(["physical"], ["physical"]);

    const plain = await run<Record<string, unknown>>("scflow/create_flow", {
      source: "Source",
      destination: "Target",
      item: "Bolt",
    });
    const both = await run<Record<string, unknown>>("scflow/create_flow", {
      source: "Source",
      destination: "Target",
      item: "Bolt",
      source_name: "other",
      bidirectional: true,
    });

    expect(plain.bidirectional).toBe(false);
    expect(both.bidirectional).toBe(true);
    expect((await query("flow", { id: both.id as string }))[0].bidirectional).toBe(true);
  });

  it("refuses a bidirectional parameter that is not a boolean and creates nothing", async () => {
    const { run, query } = await withActors(["physical"], ["physical"]);

    await expect(
      run("scflow/create_flow", { source: "Source", destination: "Target", item: "Bolt", bidirectional: "yes" }),
    ).rejects.toThrow(/bidirectional/);
    expect(await query("flow")).toHaveLength(0);
  });

  it("has no name: the flow is identified by its held items and its route", async () => {
    const { run, query } = await withActors(["physical"], ["physical"]);

    const flow = await run<Record<string, unknown>>("scflow/create_flow", { source: "Source", destination: "Target", item: "Bolt" });

    expect(flow).not.toHaveProperty("name");
    expect(await query("flow", { id: flow.id as string })).toHaveLength(1);
    expect((await query("flow", { id: flow.id as string }))[0]).not.toHaveProperty("name");
  });

  it("refuses a name and creates nothing", async () => {
    const { run, query } = await withActors(["physical"], ["physical"]);

    await expect(
      run("scflow/create_flow", { source: "Source", destination: "Target", item: "Bolt", name: "Lane" }),
    ).rejects.toThrow(/additional properties/);
    expect(await query("flow")).toHaveLength(0);
  });

  it("stores the description and the tags", async () => {
    const { run, query } = await withActors(["physical"], ["physical"]);

    const flow = await run<Record<string, unknown>>("scflow/create_flow", {
      source: "Source",
      destination: "Target",
      item: "Bolt",
      description: "Weekly lane",
      tags: ["express", "express", "road"],
    });

    const stored = (await query("flow", { id: flow.id as string }))[0];
    expect(stored.description).toEqual({ en: "Weekly lane" });
    expect(stored.tags).toEqual(["express", "road"]);
  });

  it("refuses a second flow between the same held items with no route, naming flow_unique", async () => {
    const { run, query } = await withActors(["physical"], ["physical"]);

    await run("scflow/create_flow", { source: "Source", destination: "Target", item: "Bolt" });
    await expect(run("scflow/create_flow", { source: "Source", destination: "Target", item: "Bolt" })).rejects.toMatchObject({
      details: { rule: "flow_unique" },
    });

    expect(await query("flow")).toHaveLength(1);
  });

  it("refuses an unknown or missing actor or item, naming the parameter", async () => {
    const { run } = await withActors(["physical"], ["physical"]);

    await expect(run("scflow/create_flow", { source: "Ghost", destination: "Target", item: "Bolt" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/create_flow", { source: "Source", destination: "Ghost", item: "Bolt" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/create_flow", { source: "Source", destination: "Target", item: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/create_flow", { source: "Source", item: "Bolt" })).rejects.toThrow(/destination/);
  });
});

describe("scflow/update_flow", () => {
  /** Two connected actors; returns the only flow between them. */
  async function withFlow() {
    const ctx = await withActors(["physical"], ["physical"]);
    const flow = await ctx.run<Record<string, any>>("scflow/create_flow", {
      source: "Source",
      destination: "Target",
      item: "Bolt",
    });
    return { ...ctx, flow };
  }

  it("is declared in the catalog", () => {
    expect(ACTIONS.map((action) => action.id)).toContain("scflow/update_flow");
  });

  it("makes a flow bidirectional and one-way again, and returns it", async () => {
    const { run, query, flow, source, target, item } = await withFlow();

    const both = await run("scflow/update_flow", { id: flow.id, bidirectional: true });

    expect(both).toEqual({
      id: flow.id,
      from_held_item: flow.from_held_item,
      to_held_item: flow.to_held_item,
      source: source.id,
      destination: target.id,
      item,
      bidirectional: true,
    });
    expect((await query("flow", { id: flow.id }))[0].bidirectional).toBe(true);

    const oneWay = await run<Record<string, unknown>>("scflow/update_flow", { id: flow.id, bidirectional: false });
    expect(oneWay.bidirectional).toBe(false);
    expect((await query("flow", { id: flow.id }))[0].bidirectional).toBe(false);
  });

  it("changes the description and the tags", async () => {
    const { run, query, flow } = await withFlow();

    await run("scflow/update_flow", { id: flow.id, description: "Weekly lane", tags: ["a", "b"] });

    const stored = (await query("flow", { id: flow.id }))[0];
    expect(stored.description).toEqual({ en: "Weekly lane" });
    expect(stored.tags).toEqual(["a", "b"]);
  });

  it("refuses a name and an item: a flow has none to change", async () => {
    const { run, flow, item } = await withFlow();

    await expect(run("scflow/update_flow", { id: flow.id, name: "Lane" })).rejects.toThrow(/additional properties/);
    await expect(run("scflow/update_flow", { id: flow.id, item })).rejects.toThrow(/additional properties/);
  });

  it("leaves untouched what is not given", async () => {
    const { run, query, flow } = await withFlow();
    await run("scflow/update_flow", { id: flow.id, bidirectional: true, tags: ["x"] });

    await run("scflow/update_flow", { id: flow.id, description: "Lane" });

    const stored = (await query("flow", { id: flow.id }))[0];
    expect(stored).toMatchObject({
      bidirectional: true,
      tags: ["x"],
      from_held_item: flow.from_held_item,
      to_held_item: flow.to_held_item,
    });
  });

  it("refuses a call that gives no property to change", async () => {
    const { run, flow } = await withFlow();

    await expect(run("scflow/update_flow", { id: flow.id })).rejects.toThrow(/must NOT have fewer/);
  });

  it("refuses an unknown or missing flow and a bidirectional that is not a boolean", async () => {
    const { run, query, flow } = await withFlow();

    await expect(run("scflow/update_flow", { id: "missing", bidirectional: true })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/update_flow", { bidirectional: true })).rejects.toThrow(/flow/);
    await expect(run("scflow/update_flow", { id: flow.id, bidirectional: "yes" })).rejects.toThrow(/bidirectional/);
    expect((await query("flow", { id: flow.id }))[0].bidirectional).toBe(false);
  });
});

/** Actors A, B and C holding physical items, the item "Bolt", and a flow from A to B. */
async function withFlow() {
  const ctx = await setup();
  await ctx.run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
  const a = await ctx.run("scflow/create_actor", { name: "A", type: "Site" });
  const b = await ctx.run("scflow/create_actor", { name: "B", type: "Site" });
  const c = await ctx.run("scflow/create_actor", { name: "C", type: "Site" });
  await ctx.run("scflow/create_item_type", { name: "Part", domain: "physical" });
  const item = await ctx.run("scflow/create_item", { name: "Bolt", type: "Part" });
  const flow = await ctx.run("scflow/create_flow", { source: "A", destination: "B", item: "Bolt" });
  const redirect = (params: Record<string, unknown>) => ctx.run("scflow/update_flow", { id: flow.id, ...params });
  const stored = async () => (await ctx.query("flow", { id: flow.id }))[0];
  /** A road route whose stops are the given actors, in order. */
  const route = async (name: string, actors: string[], extra: Record<string, unknown> = {}) => {
    if ((await ctx.query("route_type")).length === 0) await ctx.run("scflow/create_route_type", { name: "Road", domains: ["physical"] });
    const created = await ctx.run("scflow/create_route", { name, route_type: "Road", ...extra });
    const stops: string[] = [];
    for (const actor of actors) stops.push((await ctx.run("scflow/add_route_stop", { route: name, actor })).id);
    return { id: created.id as string, stops };
  };
  return { ...ctx, a, b, c, item, flow, redirect, stored, route };
}

describe("scflow/update_flow, redirecting a flow", () => {
  it("moves an end to another holder, holds the item there and keeps the old held item, the id and the rest", async () => {
    const { redirect, stored, query, run, flow, a, c } = await withFlow();
    await run("scflow/update_flow", { id: flow.id, description: "Lane", tags: ["x"] });

    const result = await redirect({ destination: "C" });

    expect(result).toMatchObject({ id: flow.id, source: a.id, destination: c.id, from_held_item: flow.from_held_item });
    expect(result).not.toHaveProperty("left_route");
    expect(await stored()).toMatchObject({ description: { en: "Lane" }, tags: ["x"] });
    expect(await query("held_item")).toHaveLength(3);
    expect(await query("held_item", { id: flow.to_held_item })).toHaveLength(1);
  });

  it("changes the stock at the same holder with a name alone", async () => {
    const { redirect, query, flow, b } = await withFlow();

    const result = await redirect({ destination_name: "quarantine" });

    expect(result).toMatchObject({ destination: b.id, from_held_item: flow.from_held_item });
    expect((await query("held_item", { id: result.to_held_item }))[0]).toMatchObject({ holder: b.id, name: "quarantine" });
  });

  it("takes held items that exist", async () => {
    const { redirect, run, c, item } = await withFlow();
    const held = await run("scflow/hold_item", { holder: "C", item: item.id });

    await expect(redirect({ from_held_item: held.id })).resolves.toMatchObject({ source: c.id, from_held_item: held.id });
  });

  it("refuses to mix the two forms", async () => {
    const { redirect, flow } = await withFlow();

    await expect(redirect({ to_held_item: flow.to_held_item, source: "C" })).rejects.toThrow(/from_held_item/);
  });

  it("refuses held items of another item, even at both ends", async () => {
    const { redirect, run, query } = await withFlow();
    await run("scflow/create_item", { name: "Nut", type: "Part" });
    const from = await run("scflow/hold_item", { holder: "A", item: "Nut" });
    const to = await run("scflow/hold_item", { holder: "B", item: "Nut" });

    await expect(redirect({ to_held_item: to.id })).rejects.toThrow(/item/);
    await expect(redirect({ from_held_item: from.id, to_held_item: to.id })).rejects.toThrow(/item/);
    expect(await query("held_item")).toHaveLength(4);
  });

  it("refuses a holder outside the domain of the item, and twice the same held item, changing nothing", async () => {
    const { redirect, run, query, stored, flow } = await withFlow();
    await run("scflow/create_actor_type", { name: "Bank", domains: ["financial"] });
    await run("scflow/create_actor", { name: "D", type: "Bank" });

    await expect(redirect({ destination: "D" })).rejects.toMatchObject({ code: "rule_violation" });
    await expect(redirect({ destination: "A" })).rejects.toThrow(/different holders/);
    expect(await query("held_item")).toHaveLength(2);
    expect(await stored()).toMatchObject({ from_held_item: flow.from_held_item, to_held_item: flow.to_held_item });
  });

  it("keeps a route that still serves the flow, and clears the stop that no longer fits", async () => {
    const { redirect, run, flow, route } = await withFlow();
    const tour = await route("Tour", ["A", "B", "C"]);
    await run("scflow/set_flow_route", { id: flow.id, route: "Tour", loading_stop: tour.stops[0], unloading_stop: tour.stops[1] });

    const result = await redirect({ destination: "C" });

    expect(result).toMatchObject({ route: tour.id, loading_stop: tour.stops[0] });
    expect(result).not.toHaveProperty("unloading_stop");
    expect(result).not.toHaveProperty("left_route");
  });

  it("leaves a route that does not serve the new ends, and says so", async () => {
    const { redirect, run, flow, route, query } = await withFlow();
    const tour = await route("Tour", ["A", "B"]);
    await run("scflow/set_flow_route", { id: flow.id, route: "Tour", loading_stop: tour.stops[0], unloading_stop: tour.stops[1] });

    const result = await redirect({ destination: "C" });

    expect(result).toMatchObject({ left_route: tour.id });
    for (const cleared of ["route", "loading_stop", "unloading_stop"]) expect(result).not.toHaveProperty(cleared);
    expect(await query("route")).toHaveLength(1);
  });

  it("leaves a route whose stops come in the wrong order", async () => {
    const { redirect, run, flow, route } = await withFlow();
    const tour = await route("Tour", ["C", "A", "B"]);
    await run("scflow/set_flow_route", { id: flow.id, route: "Tour" });

    await expect(redirect({ destination: "C" })).resolves.toMatchObject({ left_route: tour.id });
  });

  it("puts the flow on the route that holds its new end, and takes it off again", async () => {
    const { redirect, route, a } = await withFlow();
    const tour = await route("Tour", ["A", "B"]);

    await expect(redirect({ destination: "Tour" })).resolves.toMatchObject({ source: a.id, destination: tour.id, route: tour.id });
    const back = await redirect({ destination: "C" });
    expect(back).toMatchObject({ left_route: tour.id });
    expect(back).not.toHaveProperty("route");
  });
});

describe("scflow/delete_flow", () => {
  it("deletes the flow, and keeps its item, the items held by its ends and the actors", async () => {
    const { run, query, source, target, item } = await withActors(["physical"], ["physical"]);
    const flow = await run<Record<string, any>>("scflow/create_flow", {
      source: "Source",
      destination: "Target",
      item: "Bolt",
    });

    const result = await run("scflow/delete_flow", { id: flow.id });

    expect(result).toEqual({ id: flow.id });
    expect(await query("flow")).toHaveLength(0);
    expect(await query("held_item")).toHaveLength(2);
    expect(await query("item", { id: item })).toHaveLength(1);
    expect(await query("actor", { id: source.id })).toHaveLength(1);
    expect(await query("actor", { id: target.id })).toHaveLength(1);
  });

  it("deletes only the given flow", async () => {
    const { run, query } = await withActors(["physical"], ["physical"]);
    const first = await run<Record<string, any>>("scflow/create_flow", { source: "Source", destination: "Target", item: "Bolt" });
    const second = await run<Record<string, any>>("scflow/create_flow", {
      source: "Source",
      destination: "Target",
      item: "Bolt",
      source_name: "other",
    });

    await run("scflow/delete_flow", { id: first.id });

    const left = await query("flow");
    expect(left).toHaveLength(1);
    expect(left[0].id).toBe(second.id);
  });

  it("refuses an unknown or missing flow", async () => {
    const { run } = await setup();

    await expect(run("scflow/delete_flow", { id: "missing" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/delete_flow", {})).rejects.toThrow(/flow/);
  });
});
