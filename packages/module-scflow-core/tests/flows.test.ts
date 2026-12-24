import { describe, expect, it } from "vitest";
import { setupActions } from "./actions-helpers.js";
import { createFlow, getCommonFlowDomains } from "../src/index.js";

async function setup() {
  return setupActions();
}

let serial = 0;

type Mcl = Awaited<ReturnType<typeof setup>>["mcl"];

/** Creates an actor whose type belongs to the given flow domains; returns the actor id. */
async function createActor(mcl: Mcl, locator: string, domains: string[]): Promise<string> {
  serial += 1;
  const type = await mcl.runCommand(locator, {
    kind: "create",
    schema: "actor_type",
    input: { name: { en: `Type ${serial}` }, domains },
  });
  const actor = await mcl.runCommand(locator, {
    kind: "create",
    schema: "actor",
    input: { name: `Actor ${serial}`, type: type.after[0].id },
  });
  return actor.after[0].id as string;
}

/** Creates an item whose type has the given flow domain; returns the item id. */
async function createItem(mcl: Mcl, locator: string, domain: string, name = "Bolt"): Promise<string> {
  serial += 1;
  const type = await mcl.runCommand(locator, {
    kind: "create",
    schema: "item_type",
    input: { name: { en: `${name} type ${serial}` }, domain },
  });
  const item = await mcl.runCommand(locator, {
    kind: "create",
    schema: "item",
    input: { name: `${name} ${serial}`, type: type.after[0].id },
  });
  return item.after[0].id as string;
}

/** The `item_at_actor` records, as `actor/item` pairs, or `actor/item/name` for a named one. */
async function heldPairs(mcl: Mcl, locator: string): Promise<string[]> {
  const { after } = await mcl.runCommand(locator, { kind: "query", schema: "item_at_actor" });
  return after.map((held: any) => `${held.actor}/${held.item}${held.name ? `/${held.name}` : ""}`).sort();
}

async function queryFlows(mcl: Mcl, locator: string) {
  const { after } = await mcl.runCommand(locator, { kind: "query", schema: "flow" });
  return after;
}

describe("getCommonFlowDomains", () => {
  it("lists the flow domains common to the two actors", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical", "information", "financial"]);
    const destination = await createActor(mcl, locator, ["physical", "information", "service"]);

    const domains = await getCommonFlowDomains(mcl, locator, { source, destination });

    expect([...domains].sort()).toEqual(["information", "physical"]);
  });

  it("lists a single domain when the actors have one in common", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical", "financial"]);
    const destination = await createActor(mcl, locator, ["financial", "service"]);

    expect(await getCommonFlowDomains(mcl, locator, { source, destination })).toEqual(["financial"]);
  });

  it("returns an empty list when the actors share no flow domain", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);
    const destination = await createActor(mcl, locator, ["service"]);

    expect(await getCommonFlowDomains(mcl, locator, { source, destination })).toEqual([]);
  });

  it("creates nothing", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);
    const destination = await createActor(mcl, locator, ["physical"]);

    await getCommonFlowDomains(mcl, locator, { source, destination });

    expect(await queryFlows(mcl, locator)).toHaveLength(0);
  });

  it("refuses an unknown actor", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);

    await expect(getCommonFlowDomains(mcl, locator, { source, destination: "missing" })).rejects.toThrow();
  });
});

describe("createFlow", () => {
  it("links the held items of the item at the source and at the destination, and makes both ends hold it", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);
    const destination = await createActor(mcl, locator, ["physical"]);
    const item = await createItem(mcl, locator, "physical");

    const flow = await createFlow(mcl, locator, { source, destination, item });

    const held = (await mcl.runCommand(locator, { kind: "query", schema: "item_at_actor" })).after as any[];
    const from = held.find((record) => record.actor === source);
    const to = held.find((record) => record.actor === destination);
    expect(flow).toMatchObject({ from_held_item: from.id, to_held_item: to.id });
    for (const derived of ["source", "destination", "item"]) expect(flow).not.toHaveProperty(derived);
    expect(await heldPairs(mcl, locator)).toEqual([`${destination}/${item}`, `${source}/${item}`].sort());
  });

  it("keeps the held item that an end already has", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);
    const destination = await createActor(mcl, locator, ["physical"]);
    const item = await createItem(mcl, locator, "physical");
    await mcl.runCommand(locator, { kind: "create", schema: "item_at_actor", input: { actor: source, item } });

    await createFlow(mcl, locator, { source, destination, item });

    expect(await heldPairs(mcl, locator)).toEqual([`${destination}/${item}`, `${source}/${item}`].sort());
  });

  it("holds the item under the name given at each end", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);
    const destination = await createActor(mcl, locator, ["physical"]);
    const item = await createItem(mcl, locator, "physical");

    await createFlow(mcl, locator, { source, destination, item, source_name: "bulk", destination_name: "picking" });

    expect(await heldPairs(mcl, locator)).toEqual([`${destination}/${item}/picking`, `${source}/${item}/bulk`].sort());
  });

  it("refuses a flow from a held item to itself, and creates nothing", async () => {
    const { mcl, locator } = await setup();
    const actor = await createActor(mcl, locator, ["physical"]);
    const item = await createItem(mcl, locator, "physical");

    await expect(createFlow(mcl, locator, { source: actor, destination: actor, item })).rejects.toThrow(/different held items/);

    expect(await queryFlows(mcl, locator)).toHaveLength(0);
  });

  it("links two held items of one actor when their names tell them apart", async () => {
    const { mcl, locator } = await setup();
    const actor = await createActor(mcl, locator, ["physical"]);
    const item = await createItem(mcl, locator, "physical");

    await createFlow(mcl, locator, { source: actor, destination: actor, item, source_name: "raw", destination_name: "finished" });

    expect(await queryFlows(mcl, locator)).toHaveLength(1);
    expect(await heldPairs(mcl, locator)).toEqual([`${actor}/${item}/finished`, `${actor}/${item}/raw`].sort());
  });

  it("refuses an item whose domain is not among the domains of an end, and creates nothing", async () => {
    const { mcl, locator, run } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);
    const destination = await createActor(mcl, locator, ["service"]);
    const item = await createItem(mcl, locator, "physical");

    await expect(run("scflow/create_flow", { source, destination, item })).rejects.toMatchObject({ code: "rule_violation" });

    expect(await queryFlows(mcl, locator)).toHaveLength(0);
    expect(await heldPairs(mcl, locator)).toEqual([]);
  });

  it("refuses an unknown item and creates nothing", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);
    const destination = await createActor(mcl, locator, ["physical"]);

    await expect(createFlow(mcl, locator, { source, destination, item: "missing" })).rejects.toThrow(/item/);

    expect(await queryFlows(mcl, locator)).toHaveLength(0);
  });

  it("creates a flow that is not bidirectional unless asked", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);
    const destination = await createActor(mcl, locator, ["physical"]);
    const item = await createItem(mcl, locator, "physical");

    const plain = await createFlow(mcl, locator, { source, destination, item });
    const both = await createFlow(mcl, locator, { source, destination, item, source_name: "other", bidirectional: true });

    expect(plain.bidirectional).toBe(false);
    expect(both.bidirectional).toBe(true);
  });

  it("gives the description and the tags it is given, and has no name", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);
    const destination = await createActor(mcl, locator, ["physical"]);
    const item = await createItem(mcl, locator, "physical");

    const flow = await createFlow(mcl, locator, {
      source,
      destination,
      item,
      description: { en: "Weekly lane" },
      tags: ["express"],
    });

    expect(flow).toMatchObject({ description: { en: "Weekly lane" }, tags: ["express"] });
    expect(flow).not.toHaveProperty("name");
  });

  it("refuses a second flow between the same held items with no route", async () => {
    const { mcl, locator } = await setup();
    const source = await createActor(mcl, locator, ["physical"]);
    const destination = await createActor(mcl, locator, ["physical"]);
    const item = await createItem(mcl, locator, "physical");

    await createFlow(mcl, locator, { source, destination, item });
    await expect(createFlow(mcl, locator, { source, destination, item })).rejects.toMatchObject({ details: { rule: "flow_unique" } });

    expect(await queryFlows(mcl, locator)).toHaveLength(1);
  });

  it("refuses an unknown actor and creates nothing", async () => {
    const { mcl, locator } = await setup();
    const actor = await createActor(mcl, locator, ["physical"]);
    const item = await createItem(mcl, locator, "physical");

    await expect(createFlow(mcl, locator, { source: actor, destination: "missing", item })).rejects.toThrow();
    await expect(createFlow(mcl, locator, { source: "missing", destination: actor, item })).rejects.toThrow();
    expect(await queryFlows(mcl, locator)).toHaveLength(0);
  });
});
