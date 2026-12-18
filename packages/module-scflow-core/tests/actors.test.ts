import { describe, expect, it } from "vitest";
import { setupActions } from "./actions-helpers.js";
import { createActor } from "../src/index.js";

async function setup() {
  return setupActions();
}

type Mcl = Awaited<ReturnType<typeof setup>>["mcl"];

async function createScope(mcl: Mcl, locator: string, name: string): Promise<string> {
  const { after } = await mcl.runCommand(locator, {
    kind: "create",
    schema: "scope",
    input: { name: { en: name } },
  });
  return after[0].id as string;
}

async function createActorType(mcl: Mcl, locator: string): Promise<string> {
  const { after } = await mcl.runCommand(locator, {
    kind: "create",
    schema: "actor_type",
    input: {
      name: { en: "Warehouse" },
      domains: ["physical"],
    },
  });
  return after[0].id as string;
}

describe("createActor", () => {
  it("creates an actor of the given type and returns it", async () => {
    const { mcl, locator } = await setup();
    const type = await createActorType(mcl, locator);

    const actor = await createActor(mcl, locator, {
      name: "Main warehouse",
      type,
      description: { en: "The central warehouse" },
    });

    expect(actor).toMatchObject({
      name: "Main warehouse",
      description: { en: "The central warehouse" },
      type,
    });
    expect(typeof actor.id).toBe("string");
  });

  it("puts the actor in the global scope when it is given none", async () => {
    const { mcl, locator } = await setup();
    const type = await createActorType(mcl, locator);
    const global = (await mcl.runCommand(locator, { kind: "query", schema: "global_scope" })).after[0];

    const actor = await createActor(mcl, locator, { name: "Warehouse", type });

    expect(actor.scope).toBe(global.id);
  });

  it("lets an explicit scope override the global scope", async () => {
    const { mcl, locator } = await setup();
    const make = await createScope(mcl, locator, "Make");
    const type = await createActorType(mcl, locator);

    const actor = await createActor(mcl, locator, { name: "Plant", type, scope: make });

    expect(actor.scope).toBe(make);
  });

  it("takes no parent actor", async () => {
    const { mcl, locator } = await setup();
    const type = await createActorType(mcl, locator);

    const actor = await createActor(mcl, locator, { name: "Warehouse", type });

    expect(actor).not.toHaveProperty("parent_actor");
  });

  it("places the actor at the given location, and at none by default", async () => {
    const { mcl, locator } = await setup();
    const type = await createActorType(mcl, locator);
    const { after } = await mcl.runCommand(locator, {
      kind: "create",
      schema: "location",
      input: { name: "Le Havre" },
    });
    const location = after[0].id as string;

    const placed = await createActor(mcl, locator, { name: "Terminal", type, location });
    const bare = await createActor(mcl, locator, { name: "Depot", type });

    expect(placed.location).toBe(location);
    expect(bare.location ?? null).toBeNull();
  });

  it("throws when the given location does not exist, and creates no actor", async () => {
    const { mcl, locator } = await setup();
    const type = await createActorType(mcl, locator);

    await expect(
      createActor(mcl, locator, { name: "Terminal", type, location: "missing" }),
    ).rejects.toThrow(/location/);

    const { after } = await mcl.runCommand(locator, { kind: "query", schema: "actor" });
    expect(after).toHaveLength(0);
  });

  it("throws when the type does not exist", async () => {
    const { mcl, locator } = await setup();

    await expect(createActor(mcl, locator, { name: "Ghost", type: "missing" })).rejects.toThrow();
  });

  it("throws when the given scope does not exist", async () => {
    const { mcl, locator } = await setup();
    const type = await createActorType(mcl, locator);

    await expect(
      createActor(mcl, locator, { name: "Warehouse", type, scope: "missing" }),
    ).rejects.toThrow();
  });
});

describe("createActor with inside", () => {
  it("creates the interior of the actor, once, and puts the actor in it", async () => {
    const { mcl, locator } = await setup();
    const type = await createActorType(mcl, locator);
    const plant = await createActor(mcl, locator, { name: "Lyon", type });

    const first = await createActor(mcl, locator, { name: "Line 1", type, inside: plant.id as string });
    const second = await createActor(mcl, locator, { name: "Line 2", type, inside: plant.id as string });

    expect(second.scope).toBe(first.scope);
    const { after } = await mcl.runCommand(locator, { kind: "query", schema: "scope", filters: { owner_actor: plant.id } });
    expect(after).toHaveLength(1);
    expect(first.scope).toBe(after[0].id);
  });

  it("throws on scope with inside and on an actor that does not exist, and creates no interior", async () => {
    const { mcl, locator } = await setup();
    const type = await createActorType(mcl, locator);
    const plant = await createActor(mcl, locator, { name: "Lyon", type });
    const scope = await createScope(mcl, locator, "Lane");

    await expect(createActor(mcl, locator, { name: "A", type, inside: plant.id as string, scope })).rejects.toThrow(/not both/);
    await expect(createActor(mcl, locator, { name: "B", type, inside: "missing" })).rejects.toThrow(/does not exist/);

    const { after } = await mcl.runCommand(locator, { kind: "query", schema: "scope", filters: { owner_actor: plant.id } });
    expect(after).toHaveLength(0);
  });
});
