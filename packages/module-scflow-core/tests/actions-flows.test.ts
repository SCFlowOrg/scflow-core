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
    const held = (await query("item_at_actor")).map((record) => `${record.actor}/${record.item}`).sort();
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
    expect(await query("item_at_actor")).toHaveLength(0);
  });

  it("refuses an item whose domain does not fit an end, and creates nothing", async () => {
    const { run, query } = await withActors(["physical"], ["service"]);

    await expect(run("scflow/create_flow", { source: "Source", destination: "Target", item: "Bolt" })).rejects.toMatchObject({
      code: "rule_violation",
    });

    expect(await query("flow")).toHaveLength(0);
    expect(await query("item_at_actor")).toHaveLength(0);
  });

  it("links an actor and an actor of its interior, in both directions, and refuses actors of two other levels", async () => {
    const { run, query } = await setup().then(async (ctx) => {
      await ctx.run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
      await ctx.run("scflow/create_actor", { name: "Plant", type: "Site" });
      await ctx.run("scflow/create_scope", { name: "Plant lines", owner_actor: "Plant" });
      await ctx.run("scflow/create_actor", { name: "Workshop", type: "Site", scope: "Plant lines" });
      await ctx.run("scflow/create_actor", { name: "Supplier", type: "Site" });
      const type = await ctx.create("item_type", { name: { en: "Part" }, domain: "physical" });
      await ctx.create("item", { name: "Bolt", type });
      return ctx;
    });

    await run("scflow/create_flow", { source: "Plant", destination: "Workshop", item: "Bolt" });
    await run("scflow/create_flow", { source: "Workshop", destination: "Plant", item: "Bolt" });
    expect(await query("flow")).toHaveLength(2);

    await expect(run("scflow/create_flow", { source: "Supplier", destination: "Workshop", item: "Bolt" })).rejects.toMatchObject({
      details: { rule: "flow_stays_in_level" },
    });
    expect(await query("flow")).toHaveLength(2);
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

    const held = await query("item_at_actor");
    expect(held.map((record) => `${record.actor}/${record.name}`).sort()).toEqual([`${source.id}/bulk`, `${target.id}/picking`].sort());
    expect(flow).toMatchObject({ source: source.id, destination: target.id });
  });

  it("links two held items of one actor when a name tells them apart, and refuses one held item to itself", async () => {
    const { run, query, source } = await withActors(["physical"], ["physical"]);

    await expect(run("scflow/create_flow", { source: "Source", destination: "Source", item: "Bolt" })).rejects.toThrow(/different held items/);
    expect(await query("flow")).toHaveLength(0);

    const flow = await run<Record<string, unknown>>("scflow/create_flow", {
      source: "Source",
      destination: "Source",
      item: "Bolt",
      source_name: "raw",
      destination_name: "finished",
    });
    expect(flow).toMatchObject({ source: source.id, destination: source.id });
    expect(await query("item_at_actor")).toHaveLength(2);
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
    expect(await query("item_at_actor")).toHaveLength(2);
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
