import { describe, expect, it } from "vitest";
import { ACTIONS } from "../src/index.js";
import { setupActions as setup } from "./actions-helpers.js";

/**
 * Sources and demands, `docs/spec/flow-model.md` (Source, Demand): a customer "Shop" that holds
 * a physical item "Pasta" and the physical item "Empty box", and a supplier "Mill".
 */
async function world() {
  const ctx = await setup();
  const { run } = ctx;
  await run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
  await run("scflow/create_actor_type", { name: "Bank", domains: ["financial"] });
  const shop = await run("scflow/create_actor", { name: "Shop", type: "Site" });
  const mill = await run("scflow/create_actor", { name: "Mill", type: "Site" });
  await run("scflow/create_item_type", { name: "Good", domain: "physical" });
  await run("scflow/create_item_type", { name: "Money", domain: "financial" });
  const pasta = await run("scflow/create_item", { name: "Pasta", type: "Good" });
  const box = await run("scflow/create_item", { name: "Empty box", type: "Good" });
  await run("scflow/create_item", { name: "Euro", type: "Money" });
  return { ...ctx, shop, mill, pasta, box };
}

describe("source and demand actions", () => {
  it("are declared with scoped unique ids", () => {
    const ids = ACTIONS.map((action) => action.id);

    for (const id of ["scflow/add_source", "scflow/remove_source", "scflow/add_demand", "scflow/remove_demand"]) {
      expect(ids).toContain(id);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("scflow/add_source", () => {
  it("holds the item when the actor does not hold it yet, and returns the source", async () => {
    const { run, query, mill, pasta } = await world();

    const source = await run("scflow/add_source", { actor: "Mill", item: "Pasta" });

    const held = await query("item_at_actor");
    expect(held).toHaveLength(1);
    expect(source).toMatchObject({ held_item: held[0].id, actor: mill.id, item: pasta.id });
    expect(await query("source")).toHaveLength(1);
    expect((await query("source"))[0].held_item).toBe(held[0].id);
  });

  it("reuses the record of an item the actor already holds", async () => {
    const { run, query, mill } = await world();
    const held = await run("scflow/hold_item", { actor: "Mill", item: "Pasta" });

    const source = await run("scflow/add_source", { actor: "Mill", item: "Pasta" });

    expect(source.held_item).toBe(held.id);
    expect(await query("item_at_actor")).toHaveLength(1);
    expect(source.actor).toBe(mill.id);
  });

  it("allows several sources on one held item, each with its own description", async () => {
    const { run, query } = await world();

    await run("scflow/add_source", { actor: "Mill", item: "Pasta", description: "Contract A" });
    await run("scflow/add_source", { actor: "Mill", item: "Pasta", description: "Contract B" });

    expect(await query("item_at_actor")).toHaveLength(1);
    const sources = await query("source");
    expect(sources).toHaveLength(2);
    expect(sources.map((source) => source.description)).toEqual([{ en: "Contract A" }, { en: "Contract B" }]);
  });

  it("takes tags", async () => {
    const { run, query } = await world();

    await run("scflow/add_source", { actor: "Mill", item: "Pasta", tags: ["bulk"] });

    expect((await query("source"))[0].tags).toEqual(["bulk"]);
  });

  it("lets one held item be a source and a demand", async () => {
    const { run, query } = await world();

    await run("scflow/add_source", { actor: "Shop", item: "Pasta" });
    await run("scflow/add_demand", { actor: "Shop", item: "Pasta" });

    expect(await query("item_at_actor")).toHaveLength(1);
    expect(await query("source")).toHaveLength(1);
    expect(await query("demand")).toHaveLength(1);
  });

  it("refuses an item whose domain the actor lacks, and holds nothing", async () => {
    const { run, query } = await world();

    await expect(run("scflow/add_source", { actor: "Mill", item: "Euro" })).rejects.toMatchObject({ code: "rule_violation" });

    expect(await query("item_at_actor")).toHaveLength(0);
    expect(await query("source")).toHaveLength(0);
  });

  it("refuses an unknown actor or item", async () => {
    const { run } = await world();

    await expect(run("scflow/add_source", { actor: "Ghost", item: "Pasta" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/add_source", { actor: "Mill", item: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
  });

  it("refuses a missing actor or item", async () => {
    const { run } = await world();

    await expect(run("scflow/add_source", { item: "Pasta" })).rejects.toThrow(/actor/);
    await expect(run("scflow/add_source", { actor: "Mill" })).rejects.toThrow(/item/);
  });
});

describe("scflow/add_demand", () => {
  it("holds the item and returns the demand: a customer ends with the product and the empty box", async () => {
    const { run, query, shop, pasta, box } = await world();

    const demand = await run("scflow/add_demand", { actor: "Shop", item: "Pasta" });
    const empty = await run("scflow/add_source", { actor: "Shop", item: "Empty box" });

    expect(demand).toMatchObject({ actor: shop.id, item: pasta.id });
    expect(empty).toMatchObject({ actor: shop.id, item: box.id });
    expect(await query("item_at_actor")).toHaveLength(2);
    expect(await query("demand")).toHaveLength(1);
    expect(await query("source")).toHaveLength(1);
  });

  it("allows several demands on one held item", async () => {
    const { run, query } = await world();

    await run("scflow/add_demand", { actor: "Shop", item: "Pasta", description: "Standard" });
    await run("scflow/add_demand", { actor: "Shop", item: "Pasta", description: "Express" });

    expect(await query("demand")).toHaveLength(2);
  });

  it("refuses an item whose domain the actor lacks, and holds nothing", async () => {
    const { run, query } = await world();

    await expect(run("scflow/add_demand", { actor: "Shop", item: "Euro" })).rejects.toMatchObject({ code: "rule_violation" });

    expect(await query("item_at_actor")).toHaveLength(0);
  });
});

describe("scflow/remove_source and scflow/remove_demand", () => {
  it("remove the source and keep the held item", async () => {
    const { run, query } = await world();
    const source = await run("scflow/add_source", { actor: "Mill", item: "Pasta" });

    const result = await run("scflow/remove_source", { id: source.id });

    expect(result).toEqual({ id: source.id });
    expect(await query("source")).toHaveLength(0);
    expect(await query("item_at_actor")).toHaveLength(1);
  });

  it("remove the demand and keep the held item", async () => {
    const { run, query } = await world();
    const demand = await run("scflow/add_demand", { actor: "Shop", item: "Pasta" });

    const result = await run("scflow/remove_demand", { id: demand.id });

    expect(result).toEqual({ id: demand.id });
    expect(await query("demand")).toHaveLength(0);
    expect(await query("item_at_actor")).toHaveLength(1);
  });

  it("remove only the one given among several", async () => {
    const { run, query } = await world();
    const first = await run("scflow/add_source", { actor: "Mill", item: "Pasta", description: "A" });
    const second = await run("scflow/add_source", { actor: "Mill", item: "Pasta", description: "B" });

    await run("scflow/remove_source", { id: first.id });

    expect((await query("source")).map((source) => source.id)).toEqual([second.id]);
  });

  it("refuse an unknown id", async () => {
    const { run } = await world();

    await expect(run("scflow/remove_source", { id: "nope" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/remove_demand", { id: "nope" })).rejects.toThrow(/(designates|names) no instance/);
  });
});

describe("deleting what carries a source or a demand", () => {
  it("scflow/release_held_item is refused without cascade and removes nothing", async () => {
    const { run, query } = await world();
    const source = await run("scflow/add_source", { actor: "Mill", item: "Pasta" });

    await expect(run("scflow/release_held_item", { id: source.held_item })).rejects.toMatchObject({ code: "constraint_violation" });

    expect(await query("item_at_actor")).toHaveLength(1);
    expect(await query("source")).toHaveLength(1);
  });

  it("scflow/release_held_item with cascade removes its sources and demands", async () => {
    const { run, query } = await world();
    const source = await run("scflow/add_source", { actor: "Shop", item: "Pasta" });
    await run("scflow/add_demand", { actor: "Shop", item: "Pasta" });
    await run("scflow/add_source", { actor: "Mill", item: "Pasta" });

    await run("scflow/release_held_item", { id: source.held_item, cascade: true });

    expect(await query("item_at_actor")).toHaveLength(1);
    expect(await query("source")).toHaveLength(1);
    expect(await query("demand")).toHaveLength(0);
  });

  it("scflow/delete_item with cascade removes the sources and demands of its held records", async () => {
    const { run, query } = await world();
    await run("scflow/add_source", { actor: "Mill", item: "Pasta" });
    await run("scflow/add_demand", { actor: "Shop", item: "Pasta" });
    await run("scflow/add_source", { actor: "Shop", item: "Empty box" });

    await run("scflow/delete_item", { id: "Pasta", cascade: true });

    expect((await query("source")).length).toBe(1);
    expect(await query("demand")).toHaveLength(0);
  });

  it("scflow/delete_actor with cascade removes the sources and demands of its held records", async () => {
    const { run, query } = await world();
    await run("scflow/add_source", { actor: "Shop", item: "Empty box" });
    await run("scflow/add_demand", { actor: "Shop", item: "Pasta" });
    await run("scflow/add_source", { actor: "Mill", item: "Pasta" });

    await run("scflow/delete_actor", { id: "Shop", cascade: true });

    expect(await query("source")).toHaveLength(1);
    expect(await query("demand")).toHaveLength(0);
  });

  it("removes the notes of a deleted source with it", async () => {
    const { run, query } = await world();
    const source = await run("scflow/add_source", { actor: "Mill", item: "Pasta" });
    await run("scflow/add_note", { annotated: source.id, content: "Seasonal" });

    await run("scflow/remove_source", { id: source.id });

    expect(await query("note")).toHaveLength(0);
  });
});
