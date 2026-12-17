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
  const global: string = (await query("global_scope"))[0].id;
  const actor = (name: string, scope = global, type = site) => create("actor", { name, type, scope });
  const held = (actorId: string, item: string, name?: string) => create("item_at_actor", { actor: actorId, item, ...(name !== undefined ? { name } : {}) });
  const flow = (from: string, to: string, more: Record<string, unknown> = {}) => create("flow", { from_held_item: from, to_held_item: to, ...more });
  const bolt = await create("item", { name: "Bolt", type: part });
  const nut = await create("item", { name: "Nut", type: part });
  const euro = await create("item", { name: "Euro", type: money });
  return { ...setup, site, bank, part, money, global, actor, held, flow, bolt, nut, euro };
}

/** Two actors of the global scope that each hold the bolt. */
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
    expect(await query("item_at_actor")).toHaveLength(0);
  });

  it("accepts a held item of a domain of the actor", async () => {
    const { actor, held, bolt, query } = await world();
    await held(await actor("Plant"), bolt);
    expect(await query("item_at_actor")).toHaveLength(1);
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
    expect(await query("item_at_actor")).toHaveLength(3);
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

describe("flow_stays_in_level", () => {
  /** `Plant` owns an interior with `Line 1`, and a lane of that interior holds `Line 2`; `Depot` is in the global level. */
  async function plantWithInterior() {
    const w = await bolts();
    const interior = await w.create("scope", { name: { en: "Interior" }, owner_actor: w.plant });
    const lane = await w.create("scope", { name: { en: "Lane" }, parent_scope: interior });
    const line1 = await w.actor("Line 1", interior);
    const line2 = await w.actor("Line 2", lane);
    return { ...w, interior, lane, line1, line2, inner1: await w.held(line1, w.bolt), inner2: await w.held(line2, w.bolt) };
  }

  it("accepts a flow between two actors of one level, lanes included", async () => {
    const { inner1, inner2, flow, query } = await plantWithInterior();
    await flow(inner1, inner2);
    expect(await query("flow")).toHaveLength(1);
  });

  it("accepts a flow between an actor and an actor of its interior, in both directions", async () => {
    const { from, inner1, flow, query } = await plantWithInterior();
    await flow(from, inner1);
    await flow(inner1, from);
    expect(await query("flow")).toHaveLength(2);
  });

  it("refuses a flow straight from an actor to an actor of an interior it does not own", async () => {
    const { to, inner1, flow } = await plantWithInterior();
    await expect(flow(to, inner1)).rejects.toMatchObject(refusedBy("flow_stays_in_level"));
  });

  it("refuses to move an actor to a level that breaks a flow, and accepts a move that keeps it", async () => {
    const { plant, depot, from, to, flow, interior, actor, create, update } = await plantWithInterior();
    await flow(from, to);
    const other = await actor("Other");
    const otherInterior = await create("scope", { name: { en: "Other interior" }, owner_actor: other });
    await expect(update("actor", depot, { scope: otherInterior })).rejects.toMatchObject(refusedBy("flow_stays_in_level"));
    await update("actor", depot, { scope: interior });
    void plant;
  });
});
