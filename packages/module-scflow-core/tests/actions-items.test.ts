import { describe, expect, it } from "vitest";
import { ACTIONS } from "../src/index.js";
import { setupActions as setup } from "./actions-helpers.js";

/**
 * A network with a physical and information site "Depot", a financial actor "Bank",
 * a physical item type "Part" with its item "Bolt", and a financial item "Euro".
 */
async function world() {
  const ctx = await setup();
  const { run } = ctx;
  await run("scflow/create_actor_type", { name: "Site", domains: ["physical", "information"] });
  await run("scflow/create_actor_type", { name: "Finance", domains: ["financial"] });
  const depot = await run("scflow/create_actor", { name: "Depot", type: "Site" });
  const annex = await run("scflow/create_actor", { name: "Annex", type: "Site" });
  const bank = await run("scflow/create_actor", { name: "Bank", type: "Finance" });
  await run("scflow/create_item_type", { name: "Part", domain: "physical" });
  await run("scflow/create_item_type", { name: "Money", domain: "financial" });
  const bolt = await run("scflow/create_item", { name: "Bolt", type: "Part" });
  const euro = await run("scflow/create_item", { name: "Euro", type: "Money" });
  return { ...ctx, depot, annex, bank, bolt, euro };
}

describe("item actions", () => {
  it("are declared with scoped unique ids", () => {
    const ids = ACTIONS.map((action) => action.id);

    for (const id of [
      "scflow/create_item_type",
      "scflow/create_item",
      "scflow/hold_item",
      "scflow/release_held_item",
    ]) {
      expect(ids).toContain(id);
    }
    expect(ids).not.toContain("scflow/assign_item_to_flow");
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("scflow/create_item_type", () => {
  it("creates an item type with its domain and returns it", async () => {
    const { run, query } = await setup();

    const type = await run("scflow/create_item_type", {
      name: { en: "Pallet", fr: "Palette" },
      domain: "physical",
      description: "A wooden pallet",
    });

    expect(type).toMatchObject({ name: { en: "Pallet", fr: "Palette" }, domain: "physical" });
    const stored = await query("item_type");
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ id: type.id, description: { en: "A wooden pallet" } });
  });

  it("refuses an unknown or missing domain and writes nothing", async () => {
    const { run, query } = await setup();

    await expect(run("scflow/create_item_type", { name: "Odd", domain: "magic" })).rejects.toThrow(/domain/);
    await expect(run("scflow/create_item_type", { name: "Odd" })).rejects.toThrow(/domain/);

    expect(await query("item_type")).toHaveLength(0);
  });

  it("refuses a missing name", async () => {
    const { run } = await setup();

    await expect(run("scflow/create_item_type", { domain: "physical" })).rejects.toThrow(/name/);
  });
});

describe("scflow/create_item", () => {
  it("creates an item whose type is given by name, with tags", async () => {
    const { run, query } = await setup();
    const type = await run("scflow/create_item_type", { name: "Part", domain: "physical" });

    const item = await run("scflow/create_item", { name: "Bolt", type: "Part", tags: ["small", "steel"] });

    expect(item).toMatchObject({ name: "Bolt", type: type.id });
    expect((await query("item", { id: item.id }))[0].tags).toEqual(["small", "steel"]);
  });

  it("accepts the id of the type", async () => {
    const { run } = await setup();
    const type = await run("scflow/create_item_type", { name: "Part", domain: "physical" });

    const item = await run("scflow/create_item", { name: "Bolt", type: type.id });

    expect(item.type).toBe(type.id);
  });

  it("refuses an unknown type and writes nothing", async () => {
    const { run, query } = await setup();

    await expect(run("scflow/create_item", { name: "Bolt", type: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);

    expect(await query("item")).toHaveLength(0);
  });

  it("refuses a missing name or type", async () => {
    const { run } = await setup();

    await expect(run("scflow/create_item", { type: "Part" })).rejects.toThrow(/name/);
    await expect(run("scflow/create_item", { name: "Bolt" })).rejects.toThrow(/type/);
  });
});

describe("scflow/update_item", () => {
  it("is declared in the catalog", () => {
    expect(ACTIONS.map((action) => action.id)).toContain("scflow/update_item");
  });

  it("renames an item given by name, and the old name no longer resolves", async () => {
    const { run, query, bolt } = await world();

    const updated = await run("scflow/update_item", { id: "Bolt", name: "Screw" });

    expect(updated.name).toBe("Screw");
    expect((await query("item", { id: bolt.id }))[0].name).toBe("Screw");
    await expect(run("scflow/update_item", { id: "Bolt", description: "x" })).rejects.toThrow(/designates no instance/);
    await expect(run("scflow/update_item", { id: "Euro", name: "Screw" })).rejects.toThrow(/name_scope/);
  });

  it("changes the description", async () => {
    const { run, query, bolt } = await world();

    await run("scflow/update_item", { id: bolt.id, description: "Steel bolt" });

    expect((await query("item", { id: bolt.id }))[0].description).toEqual({ en: "Steel bolt" });
  });

  it("refuses a type of another domain, even for an item nothing holds", async () => {
    const { run, query, bolt } = await world();
    const before = (await query("item", { id: bolt.id }))[0].type;

    await expect(run("scflow/update_item", { id: "Bolt", type: "Money" })).rejects.toThrow(/domain of an item never changes/);
    expect((await query("item", { id: bolt.id }))[0].type).toBe(before);
  });

  it("changes the type of an item given by name, and refuses an unknown type", async () => {
    const { run, query, bolt } = await world();
    await run("scflow/create_item_type", { name: "Tool", domain: "physical" });

    const updated = await run("scflow/update_item", { id: "Bolt", type: "Tool" });

    const stored = (await query("item", { id: bolt.id }))[0];
    expect(updated.type).toBe(stored.type);
    expect(stored.type).not.toBe(bolt.type);
    await expect(run("scflow/update_item", { id: "Bolt", type: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
  });

  it("keeps the held records when a change of type to another domain is refused", async () => {
    const { run, query, bolt } = await world();
    await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });

    await expect(run("scflow/update_item", { id: "Bolt", type: "Money" })).rejects.toThrow(/domain of an item never changes/);

    expect(await query("held_item")).toHaveLength(1);
    expect((await query("item", { id: bolt.id }))[0].type).toBe(bolt.type);
  });

  it("refuses a call that gives no property to change, and an unknown or missing item", async () => {
    const { run } = await world();

    await expect(run("scflow/update_item", { id: "Bolt" })).rejects.toThrow(/must NOT have fewer/);
    await expect(run("scflow/update_item", { id: "Ghost", name: "X" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/update_item", { name: "X" })).rejects.toThrow(/item/);
  });
});

describe("scflow/hold_item", () => {
  it("makes an actor hold an item, both given by name", async () => {
    const { run, query, depot, bolt } = await world();

    const held = await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });

    expect(held).toMatchObject({ holder: depot.id, item: bolt.id });
    expect(typeof held.id).toBe("string");
    expect(await query("held_item")).toHaveLength(1);
  });

  it("returns the existing record when the actor already holds the item", async () => {
    const { run, query } = await world();
    const first = await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });

    const second = await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });

    expect(second.id).toBe(first.id);
    expect(await query("held_item")).toHaveLength(1);
  });

  it("lets two actors hold the same item", async () => {
    const { run, query } = await world();

    await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });
    await run("scflow/hold_item", { holder: "Annex", item: "Bolt" });

    expect(await query("held_item")).toHaveLength(2);
  });

  it("refuses an item whose domain is not among the domains of the actor, and writes nothing", async () => {
    const { run, query } = await world();

    await expect(run("scflow/hold_item", { holder: "Depot", item: "Euro" })).rejects.toMatchObject({ code: "rule_violation", details: { rule: "held_item_domain" } });
    await expect(run("scflow/hold_item", { holder: "Bank", item: "Bolt" })).rejects.toMatchObject({ code: "rule_violation", details: { rule: "held_item_domain" } });

    expect(await query("held_item")).toHaveLength(0);
  });

  it("refuses an unknown actor or item, naming the parameter", async () => {
    const { run } = await world();

    await expect(run("scflow/hold_item", { holder: "Ghost", item: "Bolt" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/hold_item", { holder: "Depot", item: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/hold_item", { item: "Bolt" })).rejects.toThrow(/holder/);
  });
});

describe("scflow/release_held_item", () => {
  it("removes the record and keeps the actor and the item", async () => {
    const { run, query, depot, bolt } = await world();
    const held = await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });

    const result = await run("scflow/release_held_item", { id: held.id });

    expect(result).toEqual({ id: held.id });
    expect(await query("held_item")).toHaveLength(0);
    expect(await query("actor", { id: depot.id })).toHaveLength(1);
    expect(await query("item", { id: bolt.id })).toHaveLength(1);
  });

  it("refuses while a transformation line uses the record, and removes nothing", async () => {
    const { run, query, create, depot } = await world();
    const held = await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });
    const transformationType = await create("transformation_type", { name: { en: "Assembly" } });
    const transformation = await create("transformation", {
      name: "Assemble",
      type: transformationType,
      holder: depot.id,
    });
    await create("transformation_line", { transformation, role: "consumed", held_item: held.id });

    await expect(run("scflow/release_held_item", { id: held.id })).rejects.toMatchObject({ code: "constraint_violation" });

    expect(await query("held_item")).toHaveLength(1);
    expect(await query("transformation_line")).toHaveLength(1);
  });

  it("deletes the transformation lines that use the record with cascade", async () => {
    const { run, query, create, depot, bolt } = await world();
    const held = await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });
    const type = await create("transformation_type", { name: { en: "Assembly" } });
    const transformation = await create("transformation", { name: "Assemble", type, holder: depot.id });
    await create("transformation_line", { transformation, held_item: held.id, role: "consumed" });

    await expect(run("scflow/release_held_item", { id: held.id })).rejects.toMatchObject({ code: "constraint_violation" });
    await run("scflow/release_held_item", { id: held.id, cascade: true });

    expect(await query("transformation_line")).toHaveLength(0);
    expect(await query("held_item", { item: bolt })).toHaveLength(0);
  });

  it("refuses an unknown or missing record", async () => {
    const { run } = await world();

    await expect(run("scflow/release_held_item", { id: "missing" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/release_held_item", {})).rejects.toThrow(/'id'/);
  });
});

describe("the name of a held item", () => {
  it("tells apart the records of one item at one actor, and defaults to empty", async () => {
    const { run, query, depot, bolt } = await world();

    const plain = await run("scflow/hold_item", { holder: "Depot", item: "Bolt" });
    const named = await run("scflow/hold_item", { holder: "Depot", item: "Bolt", name: "bulk" });

    expect(plain).toMatchObject({ holder: depot.id, item: bolt.id, name: "" });
    expect(named).toMatchObject({ holder: depot.id, item: bolt.id, name: "bulk" });
    expect(named.id).not.toBe(plain.id);
    expect(await query("held_item")).toHaveLength(2);
  });

  it("returns the existing record for the same actor, item and name, and refuses a duplicate written below the actions", async () => {
    const { run, query, create, depot, bolt } = await world();
    const first = await run("scflow/hold_item", { holder: "Depot", item: "Bolt", name: "bulk" });

    const second = await run("scflow/hold_item", { holder: "Depot", item: "Bolt", name: "bulk" });

    expect(second.id).toBe(first.id);
    await expect(create("held_item", { holder: depot.id, item: bolt.id, name: "bulk" })).rejects.toMatchObject({
      code: "rule_violation",
      details: { rule: "held_item_unique" },
    });
    expect(await query("held_item")).toHaveLength(1);
  });

  it("is refused to a flow's release: a held item with a flow is released only with its flows", async () => {
    const { run, query } = await world();
    await run("scflow/create_flow", { source: "Depot", destination: "Annex", item: "Bolt" });
    const held = (await query("held_item", { holder: (await query("actor", { name: "Depot" }))[0].id }))[0];

    await expect(run("scflow/release_held_item", { id: held.id })).rejects.toMatchObject({ code: "constraint_violation" });
    expect(await query("flow")).toHaveLength(1);

    await run("scflow/release_held_item", { id: held.id, cascade: true });
    expect(await query("flow")).toHaveLength(0);
    expect(await query("held_item")).toHaveLength(1);
  });
});
