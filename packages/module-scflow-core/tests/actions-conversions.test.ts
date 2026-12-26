import { describe, expect, it } from "vitest";
import { ACTIONS } from "../src/index.js";
import { setupActions as setup } from "./actions-helpers.js";

/**
 * A network with an actor "Depot", the physical items "Bolt" and "Nut",
 * the information item "Order" and the financial item "Euro".
 */
async function world() {
  const ctx = await setup();
  const { run } = ctx;
  await run("scflow/create_actor_type", { name: "Site", domains: ["physical", "information"] });
  const depot = await run("scflow/create_actor", { name: "Depot", type: "Site" });
  await run("scflow/create_item_type", { name: "Part", domain: "physical" });
  await run("scflow/create_item_type", { name: "Document", domain: "information" });
  await run("scflow/create_item_type", { name: "Money", domain: "financial" });
  const bolt = await run("scflow/create_item", { name: "Bolt", type: "Part" });
  const nut = await run("scflow/create_item", { name: "Nut", type: "Part" });
  const order = await run("scflow/create_item", { name: "Order", type: "Document" });
  const euro = await run("scflow/create_item", { name: "Euro", type: "Money" });
  return { ...ctx, depot, bolt, nut, order, euro };
}

describe("conversion actions", () => {
  it("are declared with scoped unique ids", () => {
    const ids = ACTIONS.map((action) => action.id);

    for (const id of ["scflow/create_conversion", "scflow/update_conversion", "scflow/delete_conversion"]) {
      expect(ids).toContain(id);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("scflow/create_conversion", () => {
  it("creates a conversion between the held items of an actor, the items given by name", async () => {
    const { run, query, depot, bolt, nut } = await world();

    const conversion = await run("scflow/create_conversion", {
      holder: "Depot",
      from_item: "Bolt",
      to_item: "Nut",
      description: "Turns bolts into nuts",
    });

    expect(conversion).toMatchObject({ holder: depot.id, from_item: bolt.id, to_item: nut.id });
    expect(conversion).not.toHaveProperty("name");
    const stored = await query("conversion");
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      id: conversion.id,
      from_held_item: conversion.from_held_item,
      to_held_item: conversion.to_held_item,
      description: { en: "Turns bolts into nuts" },
    });
    // the actor and the items are those of the held items, and the actor holds what it did not hold yet
    expect(stored[0]).not.toHaveProperty("actor");
    const held = await query("held_item", { holder: depot.id });
    expect(held.map((record) => record.id).sort()).toEqual([conversion.from_held_item, conversion.to_held_item].sort());
  });

  it("uses the held items that exist, found by their names", async () => {
    const { run, query, depot, bolt } = await world();
    const available = await run("scflow/hold_item", { holder: "Depot", item: "Bolt", name: "available" });
    const quarantine = await run("scflow/hold_item", { holder: "Depot", item: "Bolt", name: "quarantine" });

    const conversion = await run("scflow/create_conversion", {
      holder: "Depot",
      from_item: "Bolt",
      to_item: "Bolt",
      from_name: "quarantine",
      to_name: "available",
    });

    expect(conversion).toMatchObject({ holder: depot.id, from_item: bolt.id, to_item: bolt.id, from_held_item: quarantine.id, to_held_item: available.id });
    expect(await query("held_item", { holder: depot.id })).toHaveLength(2);
  });

  it("creates a conversion without a name or a description", async () => {
    const { run, query, depot, bolt, nut } = await world();

    const conversion = await run("scflow/create_conversion", { holder: depot.id, from_item: bolt.id, to_item: nut.id });

    expect(conversion).not.toHaveProperty("name");
    expect(await query("conversion")).toHaveLength(1);
  });

  it("accepts the same item at both ends under two names, and refuses it under one", async () => {
    const { run, query, depot, bolt } = await world();

    const conversion = await run("scflow/create_conversion", {
      holder: depot.id,
      from_item: bolt.id,
      to_item: bolt.id,
      from_name: "available",
      to_name: "quarantine",
    });
    expect(conversion).toMatchObject({ from_item: bolt.id, to_item: bolt.id });
    expect(conversion.from_held_item).not.toBe(conversion.to_held_item);

    await expect(run("scflow/create_conversion", { holder: depot.id, from_item: bolt.id, to_item: bolt.id })).rejects.toThrow(/two different held items/);
    expect(await query("conversion")).toHaveLength(1);
  });

  it("takes two held items that exist, in place of the actor and the items, and never a mix", async () => {
    const { run, query, depot, bolt, nut } = await world();
    const from = await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });
    const to = await run("scflow/hold_item", { holder: "Depot", item: "Nut" });

    const conversion = await run("scflow/create_conversion", { from_held_item: from.id, to_held_item: to.id });

    expect(conversion).toMatchObject({ holder: depot.id, from_item: bolt.id, to_item: nut.id, from_held_item: from.id, to_held_item: to.id });
    await expect(run("scflow/create_conversion", { from_held_item: from.id, to_held_item: to.id, holder: "Depot" })).rejects.toThrow(/none of holder/);
    await expect(run("scflow/create_conversion", { from_held_item: from.id })).rejects.toThrow(/to_held_item/);
    expect(await query("conversion")).toHaveLength(1);
  });

  it("refuses two held items of two actors (conversion_same_holder) and the same pair twice (conversion_unique)", async () => {
    const { run, create, query } = await world();
    const from = await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });
    await run("scflow/create_actor", { name: "Shop", type: "Site" });
    const elsewhere = await run("scflow/hold_item", { holder: "Shop", item: "Nut" });
    const to = await run("scflow/hold_item", { holder: "Depot", item: "Nut" });

    await expect(run("scflow/create_conversion", { from_held_item: from.id, to_held_item: elsewhere.id })).rejects.toMatchObject({
      code: "rule_violation",
      details: { rule: "conversion_same_holder" },
    });
    await create("conversion", { from_held_item: from.id, to_held_item: to.id });
    await expect(run("scflow/create_conversion", { from_held_item: from.id, to_held_item: to.id })).rejects.toMatchObject({
      details: { rule: "conversion_unique" },
    });
    expect(await query("conversion")).toHaveLength(1);
  });

  it("refuses two items of different domains and writes nothing", async () => {
    const { run, query } = await world();

    await expect(
      run("scflow/create_conversion", { holder: "Depot", from_item: "Bolt", to_item: "Order" }),
    ).rejects.toThrow(/domain/);

    expect(await query("conversion")).toHaveLength(0);
    // the action is atomic: the held items it would have created are not left behind
    expect(await query("held_item")).toHaveLength(0);
  });

  it("refuses a missing or unknown actor or item", async () => {
    const { run, query } = await world();

    await expect(run("scflow/create_conversion", { from_item: "Bolt", to_item: "Nut" })).rejects.toThrow(/holder/);
    await expect(run("scflow/create_conversion", { holder: "Depot", to_item: "Nut" })).rejects.toThrow(/from_item/);
    await expect(run("scflow/create_conversion", { holder: "Depot", from_item: "Bolt" })).rejects.toThrow(/to_item/);
    await expect(
      run("scflow/create_conversion", { holder: "Ghost", from_item: "Bolt", to_item: "Nut" }),
    ).rejects.toThrow(/(designates|names) no instance/);
    await expect(
      run("scflow/create_conversion", { holder: "Depot", from_item: "Ghost", to_item: "Nut" }),
    ).rejects.toThrow(/(designates|names) no instance/);

    expect(await query("conversion")).toHaveLength(0);
  });
});

describe("scflow/update_conversion", () => {
  async function converted() {
    const ctx = await world();
    const conversion = await ctx.run("scflow/create_conversion", {
      holder: "Depot",
      from_item: "Bolt",
      to_item: "Nut",
      description: { en: "Turns bolts into nuts" },
    });
    return { ...ctx, conversion };
  }

  it("refuses a name: a conversion has none", async () => {
    const { run, conversion } = await converted();

    await expect(run("scflow/update_conversion", { id: conversion.id, name: "Machining" })).rejects.toThrow(/additional properties/);
    await expect(run("scflow/create_conversion", { holder: "Depot", from_item: "Bolt", to_item: "Nut", name: "Machining" })).rejects.toThrow(
      /additional properties/,
    );
  });

  it("changes its description by languages, the conversion given by its id", async () => {
    const { run, query, conversion } = await converted();

    await run("scflow/update_conversion", { id: conversion.id, description: { fr: "Transforme" } });

    expect((await query("conversion"))[0].description).toEqual({ en: "Turns bolts into nuts", fr: "Transforme" });
  });

  it("clears the description with null", async () => {
    const { run, query, conversion } = await converted();

    await run("scflow/update_conversion", { id: conversion.id, description: null });

    const stored = (await query("conversion"))[0];
    expect(Object.keys(stored.description ?? {})).toHaveLength(0);
  });

  it("keeps the two held items, so the actor and the two items", async () => {
    const { run, query, conversion } = await converted();

    const updated = await run("scflow/update_conversion", { id: conversion.id, description: "Cutting" });

    expect(updated).toMatchObject({ holder: conversion.holder, from_item: conversion.from_item, to_item: conversion.to_item });
    expect((await query("conversion"))[0]).toMatchObject({ from_held_item: conversion.from_held_item, to_held_item: conversion.to_held_item });
  });

  it("refuses to change a held item: a conversion links the same two for ever", async () => {
    const { run, conversion } = await converted();

    await expect(run("scflow/update_conversion", { id: conversion.id, from_held_item: conversion.to_held_item })).rejects.toThrow(/additional properties/);
  });

  it("refuses a call that changes nothing and an unknown conversion", async () => {
    const { run, conversion } = await converted();

    await expect(run("scflow/update_conversion", { id: conversion.id })).rejects.toThrow(/must NOT have fewer/);
    await expect(run("scflow/update_conversion", { id: "missing", description: "X" })).rejects.toThrow(/conversion/);
    await expect(run("scflow/update_conversion", { description: "X" })).rejects.toThrow(/conversion/);
  });
});

describe("scflow/delete_conversion", () => {
  it("deletes the conversion and its notes, and keeps the actor and the items", async () => {
    const { run, query } = await world();
    const conversion = await run("scflow/create_conversion", { holder: "Depot", from_item: "Bolt", to_item: "Nut" });
    await run("scflow/add_note", { annotated: conversion.id, content: "A note" });

    const result = await run("scflow/delete_conversion", { id: conversion.id });

    expect(result).toEqual({ id: conversion.id });
    expect(await query("conversion")).toHaveLength(0);
    expect(await query("note")).toHaveLength(0);
    expect(await query("actor")).toHaveLength(1);
    expect(await query("item")).toHaveLength(4);
  });

  it("refuses an unknown conversion", async () => {
    const { run } = await world();

    await expect(run("scflow/delete_conversion", { id: "missing" })).rejects.toThrow(/(designates|names) no instance/);
  });
});

describe("held items of a conversion", () => {
  it("scflow/release_held_item is refused while a conversion links the held item, and cascade deletes the conversion only", async () => {
    const { run, query } = await world();
    const conversion = await run("scflow/create_conversion", { holder: "Depot", from_item: "Bolt", to_item: "Nut" });

    await expect(run("scflow/release_held_item", { id: conversion.from_held_item })).rejects.toMatchObject({ code: "constraint_violation" });
    expect(await query("conversion")).toHaveLength(1);

    await run("scflow/release_held_item", { id: conversion.from_held_item, cascade: true });

    expect(await query("conversion")).toHaveLength(0);
    expect((await query("held_item")).map((record) => record.id)).toEqual([conversion.to_held_item]);
  });
});

describe("deletions that reach conversions", () => {
  async function converted() {
    const ctx = await world();
    const conversion = await ctx.run("scflow/create_conversion", { holder: "Depot", from_item: "Bolt", to_item: "Nut" });
    return { ...ctx, conversion };
  }

  it("scflow/delete_item is refused while a conversion references the item, and counts it", async () => {
    const { run, query } = await converted();

    await expect(run("scflow/delete_item", { id: "Bolt" })).rejects.toMatchObject({ code: "constraint_violation" });
    await expect(run("scflow/delete_item", { id: "Nut" })).rejects.toMatchObject({ code: "constraint_violation" });

    expect(await query("conversion")).toHaveLength(1);
  });

  it("scflow/delete_item with cascade deletes the conversions that reference the item", async () => {
    const { run, query } = await converted();

    await run("scflow/delete_item", { id: "Nut", cascade: true });

    expect(await query("conversion")).toHaveLength(0);
    expect((await query("item")).map((item) => item.name).sort()).toEqual(["Bolt", "Euro", "Order"]);
  });

  it("scflow/delete_actor is refused while the actor owns a conversion, and counts it", async () => {
    const { run, query } = await converted();

    await expect(run("scflow/delete_actor", { id: "Depot" })).rejects.toMatchObject({ code: "constraint_violation" });

    expect(await query("conversion")).toHaveLength(1);
  });

  it("scflow/delete_actor with cascade deletes the conversions of the actor and keeps the items", async () => {
    const { run, query } = await converted();

    await run("scflow/delete_actor", { id: "Depot", cascade: true });

    expect(await query("conversion")).toHaveLength(0);
    expect(await query("item")).toHaveLength(4);
  });

  it("scflow/delete_item_type with cascade deletes the conversions of its items", async () => {
    const { run, query } = await converted();

    await run("scflow/delete_item_type", { id: "Part", cascade: true });

    expect(await query("conversion")).toHaveLength(0);
  });

  it("scflow/inspect_delete_impact lists the conversions that a cascade removes", async () => {
    const { run, conversion } = await converted();

    const byItem = await run<any>("scflow/inspect_delete_impact", { targets: [{ schema: "item", ref: "Bolt" }] });
    const byActor = await run<any>("scflow/inspect_delete_impact", { targets: [{ schema: "actor", ref: "Depot" }] });
    const direct = await run<any>("scflow/inspect_delete_impact", {
      targets: [{ schema: "conversion", ref: conversion.id }],
    });

    expect(byItem.cascaded.conversions).toHaveLength(1);
    expect(byItem.counts.conversions).toBe(1);
    // the conversion and the held item of the item that it links
    expect(byItem.counts.total).toBe(2);
    expect(byActor.cascaded.conversions).toEqual([expect.objectContaining({ id: conversion.id })]);
    expect(direct.targets).toEqual([expect.objectContaining({ schema: "conversion", id: conversion.id })]);
    expect(direct.cascaded.conversions).toEqual([]);
    expect(direct.hasSideEffects).toBe(false);
  });
});

describe("conversion tags", () => {
  it("scflow/create_conversion stores the given tags, without duplicates", async () => {
    const { run, query } = await world();

    await run("scflow/create_conversion", {
      holder: "Depot",
      from_item: "Bolt",
      to_item: "Nut",
      tags: ["machining", "steel", "steel"],
    });

    expect((await query("conversion"))[0].tags).toEqual(["machining", "steel"]);
  });

  it("scflow/create_conversion refuses tags that are not a list of non-empty strings", async () => {
    const { run, query } = await world();

    await expect(
      run("scflow/create_conversion", { holder: "Depot", from_item: "Bolt", to_item: "Nut", tags: "steel" }),
    ).rejects.toThrow(/tags/);

    expect(await query("conversion")).toHaveLength(0);
  });

  it("scflow/update_conversion replaces the tags and clears them with an empty list", async () => {
    const { run, query } = await world();
    const conversion = await run("scflow/create_conversion", {
      holder: "Depot",
      from_item: "Bolt",
      to_item: "Nut",
      tags: ["a", "b"],
    });

    await run("scflow/update_conversion", { id: conversion.id, tags: ["c"] });
    expect((await query("conversion"))[0].tags).toEqual(["c"]);

    await run("scflow/update_conversion", { id: conversion.id, tags: [] });
    expect((await query("conversion"))[0].tags ?? []).toEqual([]);
  });

  it("scflow/add_tags and scflow/remove_tags work on a conversion, found by its id", async () => {
    const { run, query } = await world();
    const conversion = await run("scflow/create_conversion", {
      holder: "Depot",
      from_item: "Bolt",
      to_item: "Nut",
      tags: ["a"],
    });

    const added = await run<any>("scflow/add_tags", { entity: conversion.id, tags: ["a", "b"] });
    expect(added).toEqual({ id: conversion.id, tags: ["a", "b"] });

    const removed = await run<any>("scflow/remove_tags", { entity: conversion.id, tags: ["a"] });
    expect(removed).toEqual({ id: conversion.id, tags: ["b"] });
    expect((await query("conversion"))[0].tags).toEqual(["b"]);
  });

  it("scflow/add_tags accepts a conversion given by its id", async () => {
    const { run } = await world();
    const conversion = await run("scflow/create_conversion", {
      holder: "Depot",
      from_item: "Bolt",
      to_item: "Nut",
    });

    await expect(run("scflow/add_tags", { entity: conversion.id, tags: ["steel"] })).resolves.toMatchObject({ tags: ["steel"] });
  });
});
