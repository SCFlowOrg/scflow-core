import { describe, expect, it } from "vitest";
import { SCHEMAS } from "../src/index.js";
import { setupActions } from "./actions-helpers.js";

async function setup() {
  return setupActions();
}


/** Holds `item` at both actors and creates a flow between the two held items; extra properties go to the flow. */
async function flowBetween(mcl: any, locator: string, source: string, destination: string, item: string, extra: Record<string, unknown> = {}) {
  const held = async (actor: string) => {
    const found = await mcl.runCommand(locator, { kind: "query", schema: "item_at_actor", filters: { actor, item } });
    if (found.after.length > 0) return found.after[0].id;
    return (await mcl.runCommand(locator, { kind: "create", schema: "item_at_actor", input: { actor, item } })).after[0].id;
  };
  return mcl.runCommand(locator, {
    kind: "create",
    schema: "flow",
    input: { from_held_item: await held(source), to_held_item: await held(destination), ...extra },
  });
}

/** An item type and an item of the physical domain. */
async function createBolt(mcl: any, locator: string): Promise<string> {
  const itemType = await mcl.runCommand(locator, { kind: "create", schema: "item_type", input: { name: { en: "Part" }, domain: "physical" } });
  return (await mcl.runCommand(locator, { kind: "create", schema: "item", input: { name: "Bolt", type: itemType.after[0].id } })).after[0].id;
}

describe("SCFLOW schemas", () => {
  it("exports the scalar types and the schemas of the model", () => {
    expect(SCHEMAS.scalar_types.map((t) => t.name)).toEqual([
      "flow_domain",
      "flow_direction",
      "transformation_role",
      "tag",
      "latitude",
      "longitude",
      "country_code",
      "un_locode",
      "lead_time",
    ]);
    expect(SCHEMAS.schemas.map((s) => s.name)).toEqual([
      "annotable",
      "note",
      "actor_type",
      "item_type",
      "flow_type",
      "actor",
      "flow",
      "item",
      "item_at_actor",
      "transformation_type",
      "transformation",
      "transformation_line",
      "conversion",
      "source",
      "demand",
      "route_type",
      "route",
      "route_stop",
      "scope_type",
      "scope",
      "global_scope",
      "location",
      "document_note",
    ]);
  });

  it("gives a flow two held items, and an item that is read through the first one", async () => {
    const { mcl, locator } = await setup();
    const type = await mcl.runCommand(locator, { kind: "create", schema: "actor_type", input: { name: { en: "Site" }, domains: ["physical"] } });
    const item = await createBolt(mcl, locator);
    const [a, b] = (
      await mcl.runCommand(locator, {
        kind: "create",
        schema: "actor",
        input: [
          { name: "A", type: type.after[0].id },
          { name: "B", type: type.after[0].id },
        ],
      })
    ).after.map((actor: any) => actor.id);

    const flow = await flowBetween(mcl, locator, a, b, item);
    const held = (await mcl.runCommand(locator, { kind: "query", schema: "item_at_actor" })).after;
    const from = held.find((record: any) => record.actor === a);
    const to = held.find((record: any) => record.actor === b);

    expect(flow.after[0]).toMatchObject({ from_held_item: from.id, to_held_item: to.id });
    for (const derived of ["source", "destination", "item"]) expect(flow.after[0]).not.toHaveProperty(derived);
    expect(from.outgoing_flows).toEqual([flow.after[0].id]);
    expect(to.incoming_flows).toEqual([flow.after[0].id]);
    expect((await mcl.runCommand(locator, { kind: "query", schema: "item", filters: { id: item } })).after[0].held_at).toHaveLength(2);
  });

  it("keys no schema by name: shared_by_name is reserved to the meta-model", () => {
    for (const schema of SCHEMAS.schemas) {
      expect(schema.shared_by_name).toBeUndefined();
    }
  });

  it("gives a name of the right type and a name_scope to every schema referred to by name, and a name to no other", () => {
    type Schema = { name: string; name_scope?: string[]; properties?: { name: string; type: string; default_value?: unknown; mandatory?: boolean }[] };
    const expected: Record<string, { type: string; scope: string[] }> = {
      actor: { type: "string", scope: ["scope.level.owner_actor"] },
      transformation: { type: "string", scope: ["actor"] },
      item: { type: "string", scope: [] },
      route: { type: "string", scope: [] },
      location: { type: "string", scope: [] },
      actor_type: { type: "localized_string", scope: [] },
      item_type: { type: "localized_string", scope: [] },
      flow_type: { type: "localized_string", scope: [] },
      route_type: { type: "localized_string", scope: [] },
      transformation_type: { type: "localized_string", scope: [] },
      scope_type: { type: "localized_string", scope: [] },
      scope: { type: "localized_string", scope: ["parent_scope", "owner_actor"] },
    };
    for (const schema of SCHEMAS.schemas as unknown as Schema[]) {
      const name = schema.properties?.find((p) => p.name === "name");
      const want = expected[schema.name];
      if (schema.name === "global_scope") {
        // it extends scope, so it keeps its name_scope, and gives its name a default
        expect(name).toMatchObject({ type: "localized_string", default_value: { en: "Global" } });
        expect(schema.name_scope).toBeUndefined();
        continue;
      }
      if (schema.name === "item_at_actor") {
        // its name tells apart the held items of one item at one actor: it may be empty, and it is no name scope
        expect(name).toMatchObject({ type: "string" });
        expect(schema.name_scope).toBeUndefined();
        continue;
      }
      if (want === undefined) {
        expect(name, `${schema.name} has no name`).toBeUndefined();
        expect(schema.name_scope, `${schema.name} is not referred to by name`).toBeUndefined();
        continue;
      }
      expect(name?.type, schema.name).toBe(want.type);
      expect(name?.default_value, `${schema.name}: a name has no default`).toBeUndefined();
      expect(schema.name_scope, schema.name).toEqual(want.scope);
    }
  });

  it("refuses a name that contains the separator", async () => {
    const { mcl, locator } = await setup();
    await expect(mcl.runCommand(locator, { kind: "create", schema: "location", input: { name: "Lyon / Line 1" } })).rejects.toThrow(/\//);
  });

  it("creates an actor_type with one or more domains and a generated id", async () => {
    const { mcl, locator } = await setup();
    const { after } = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Warehouse", fr: "Entrepôt" }, domains: ["physical", "information"] },
    });
    expect(after[0]).toMatchObject({
      name: { en: "Warehouse", fr: "Entrepôt" },
      domains: ["physical", "information"],
    });
    expect(typeof after[0].id).toBe("string");
    expect(after[0].id).not.toBe("");
  });

  it("refuses an actor_type without any domain", async () => {
    const { mcl, locator } = await setup();
    await expect(
      mcl.runCommand(locator, {
        kind: "create",
        schema: "actor_type",
        input: { name: { en: "Warehouse" }, domains: [] },
      }),
    ).rejects.toThrow();
  });

  it("refuses an actor_type whose domains hold the same domain twice", async () => {
    const { mcl, locator } = await setup();
    await expect(
      mcl.runCommand(locator, {
        kind: "create",
        schema: "actor_type",
        input: { name: { en: "Warehouse" }, domains: ["physical", "physical"] },
      }),
    ).rejects.toThrow();
  });

  it("stores the domains of an actor_type in the declaration order of flow_domain", async () => {
    const { mcl, locator } = await setup();
    const { after } = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Bank" }, domains: ["service", "information", "physical"] },
    });
    expect(after[0].domains).toEqual(["physical", "information", "service"]);
  });

  it("refuses an instance without any name language", async () => {
    const { mcl, locator } = await setup();
    await expect(
      mcl.runCommand(locator, {
        kind: "create",
        schema: "actor_type",
        input: { name: {}, domains: ["physical"] },
      }),
    ).rejects.toThrow();
  });

  it("refuses an item_type domain outside the four flow domains", async () => {
    const { mcl, locator } = await setup();
    await expect(
      mcl.runCommand(locator, {
        kind: "create",
        schema: "item_type",
        input: { name: { en: "Pallet" }, domain: "magic" },
      }),
    ).rejects.toThrow();
  });

  it("creates an item_type with one domain", async () => {
    const { mcl, locator } = await setup();
    const itemType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "item_type",
      input: { name: { en: "Pallet" }, domain: "physical" },
    });
    expect(itemType.after[0]).toMatchObject({ name: { en: "Pallet" }, domain: "physical" });
  });

  async function createActors(mcl: any, locator: any) {
    const actorType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Site" }, domains: ["physical", "financial"] },
    });
    const actors = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: [
        { name: "A", type: actorType.after[0].id },
        { name: "B", type: actorType.after[0].id },
      ],
    });
    return { source: actors.after[0].id, destination: actors.after[1].id };
  }

  it("creates a flow with no domain, and no type unless given", async () => {
    const { mcl, locator } = await setup();
    const { source, destination } = await createActors(mcl, locator);
    const item = await createBolt(mcl, locator);
    const { after } = await flowBetween(mcl, locator, source, destination, item);
    expect(after[0]).toHaveProperty("from_held_item");
    expect(after[0]).not.toHaveProperty("domain");
    expect(after[0].type ?? null).toBeNull();
  });

  it("declares no domain property on a flow", () => {
    const flow = SCHEMAS.schemas.find((s) => s.name === "flow") as { properties: { name: string }[] };
    expect(flow.properties.map((p) => p.name)).not.toContain("domain");
  });

  it("gives a flow a description and no name", () => {
    const flow = SCHEMAS.schemas.find((s) => s.name === "flow") as { properties: { name: string }[] };
    const names = flow.properties.map((p) => p.name);
    expect(names).toContain("description");
    expect(names).not.toContain("name");
  });

  it("gives a conversion a description and no name", () => {
    const conversion = SCHEMAS.schemas.find((s) => s.name === "conversion") as { properties: { name: string }[] };
    const names = conversion.properties.map((p) => p.name);
    expect(names).toContain("description");
    expect(names).not.toContain("name");
  });

  it("refuses a flow without one of its held items", async () => {
    const { mcl, locator } = await setup();
    const { source, destination } = await createActors(mcl, locator);
    const item = await createBolt(mcl, locator);
    const held = (await flowBetween(mcl, locator, source, destination, item)).after[0];
    await expect(mcl.runCommand(locator, { kind: "create", schema: "flow", input: { from_held_item: held.from_held_item } })).rejects.toThrow(/to_held_item/);
    await expect(mcl.runCommand(locator, { kind: "create", schema: "flow", input: { to_held_item: held.to_held_item } })).rejects.toThrow(/from_held_item/);
  });

  it("changes the type of an actor and of an item", async () => {
    const { mcl, locator } = await setup();
    const types = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: [
        { name: { en: "Site" }, domains: ["physical"] },
        { name: { en: "Depot" }, domains: ["physical"] },
      ],
    });
    const actor = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: { name: "A", type: types.after[0].id },
    });
    const updatedActor = await mcl.runCommand(locator, {
      kind: "update",
      schema: "actor",
      filters: { id: actor.after[0].id },
      input: { type: types.after[1].id },
    });
    expect(updatedActor.after[0]).toMatchObject({ type: types.after[1].id });

    const itemTypes = await mcl.runCommand(locator, {
      kind: "create",
      schema: "item_type",
      input: [
        { name: { en: "Part" }, domain: "physical" },
        { name: { en: "Tool" }, domain: "physical" },
      ],
    });
    const item = await mcl.runCommand(locator, {
      kind: "create",
      schema: "item",
      input: { name: "Bolt", type: itemTypes.after[0].id },
    });
    const updatedItem = await mcl.runCommand(locator, {
      kind: "update",
      schema: "item",
      filters: { id: item.after[0].id },
      input: { type: itemTypes.after[1].id },
    });
    expect(updatedItem.after[0]).toMatchObject({ type: itemTypes.after[1].id });
  });

  it("adds a translation without touching the other languages", async () => {
    const { mcl, locator } = await setup();
    const created = await mcl.runCommand(locator, {
      kind: "create",
      schema: "item_type",
      input: { name: { en: "Pallet" }, description: { en: "A wooden pallet" }, domain: "physical" },
    });
    const id = created.after[0].id;
    const updated = await mcl.runCommand(locator, {
      kind: "update",
      schema: "item_type",
      filters: { id },
      input: { name: { set: { fr: "Palette" } } },
    });
    expect(updated.after[0].name).toEqual({ en: "Pallet", fr: "Palette" });
  });

  it("has no flow_network schema: the dataset is the network", () => {
    expect(SCHEMAS.schemas.map((s) => s.name)).not.toContain("flow_network");
  });

  it("keeps a scope to a name, a description, a container and its level", () => {
    const scope = SCHEMAS.schemas.find((s) => s.name === "scope") as { properties: { name: string }[] };
    expect(scope.properties.map((p) => p.name)).toEqual(["name", "description", "parent_scope", "owner_actor", "type", "level"]);
  });

  it("creates a scope as a lane of the global scope", async () => {
    const { mcl, locator } = await setup();
    const { after } = await mcl.runCommand(locator, {
      kind: "create",
      schema: "scope",
      input: { name: { en: "Make" } },
    });
    const global = (await mcl.runCommand(locator, { kind: "query", schema: "global_scope" })).after[0];
    expect(after[0]).toMatchObject({ name: { en: "Make" }, parent_scope: global.id, level: global.id });
    expect(typeof after[0].id).toBe("string");
  });

  it("refuses a scope without any name language", async () => {
    const { mcl, locator } = await setup();
    await expect(
      mcl.runCommand(locator, {
        kind: "create",
        schema: "scope",
        input: { name: {} },
      }),
    ).rejects.toThrow();
  });

  it("gives an actor_type no scope", async () => {
    const { mcl, locator } = await setup();
    const { after } = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Warehouse" }, domains: ["physical"] },
    });
    expect(after[0]).not.toHaveProperty("default_scope");
    const type = SCHEMAS.schemas.find((s) => s.name === "actor_type") as { properties: { name: string }[] };
    expect(type.properties.map((p) => p.name)).not.toContain("default_scope");
  });



  it("refuses to delete an item that an actor holds, and deletes it once released", async () => {
    const { mcl, locator } = await setup();
    const actorType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Warehouse" }, domains: ["physical"] },
    });
    const itemType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "item_type",
      input: { name: { en: "Pallet" }, domain: "physical" },
    });
    const actor = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: { name: "A", type: actorType.after[0].id },
    });
    const item = await mcl.runCommand(locator, {
      kind: "create",
      schema: "item",
      input: { name: "Pallet", type: itemType.after[0].id },
    });
    const held = await mcl.runCommand(locator, {
      kind: "create",
      schema: "item_at_actor",
      input: { actor: actor.after[0].id, item: item.after[0].id },
    });

    await expect(
      mcl.runCommand(locator, { kind: "delete", schema: "item", filters: { id: item.after[0].id } }),
    ).rejects.toMatchObject({ code: "constraint_violation" });
    expect((await mcl.runCommand(locator, { kind: "query", schema: "item" })).after).toHaveLength(1);

    await mcl.runCommand(locator, { kind: "delete", schema: "item_at_actor", filters: { id: held.after[0].id } });
    await mcl.runCommand(locator, { kind: "delete", schema: "item", filters: { id: item.after[0].id } });
    expect((await mcl.runCommand(locator, { kind: "query", schema: "item" })).after).toEqual([]);
  });

  it("deletes the items an actor holds with the actor", async () => {
    const { mcl, locator } = await setup();
    const actorType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Warehouse" }, domains: ["physical"] },
    });
    const itemType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "item_type",
      input: { name: { en: "Pallet" }, domain: "physical" },
    });
    const actor = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: { name: "A", type: actorType.after[0].id },
    });
    const item = await mcl.runCommand(locator, {
      kind: "create",
      schema: "item",
      input: { name: "Pallet", type: itemType.after[0].id },
    });
    await mcl.runCommand(locator, {
      kind: "create",
      schema: "item_at_actor",
      input: { actor: actor.after[0].id, item: item.after[0].id },
    });

    const deleted = await mcl.runCommand(locator, { kind: "delete", schema: "actor", filters: { id: actor.after[0].id }, cascade: true });
    expect(deleted["cascade-deleted"]).toHaveLength(1);
    expect((await mcl.runCommand(locator, { kind: "query", schema: "item_at_actor" })).after).toEqual([]);
    expect((await mcl.runCommand(locator, { kind: "query", schema: "item" })).after).toHaveLength(1);
  });

  it("places an actor in a scope", async () => {
    const { mcl, locator } = await setup();
    const scope = await mcl.runCommand(locator, {
      kind: "create",
      schema: "scope",
      input: { name: { en: "Source" } },
    });
    const actorType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Supplier" }, domains: ["physical"] },
    });
    const { after } = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: { name: "A", type: actorType.after[0].id, scope: scope.after[0].id },
    });
    expect(after[0].scope).toBe(scope.after[0].id);
  });

  it("declares a location with only a mandatory name, and no relation to actors", () => {
    const location = SCHEMAS.schemas.find((s) => s.name === "location") as {
      is_root?: boolean;
      properties: { name: string; type: string; mandatory?: boolean }[];
    };
    expect(location.is_root).toBe(true);
    expect(location.properties.map((p) => [p.name, p.type])).toEqual([
      ["name", "string"],
      ["description", "localized_markdown"],
      ["latitude", "latitude"],
      ["longitude", "longitude"],
      ["address", "string"],
      ["postal_code", "string"],
      ["city", "string"],
      ["country_code", "country_code"],
      ["un_locode", "un_locode"],
      ["timezone", "string"],
    ]);
    expect(location.properties.some((p) => p.mandatory)).toBe(false);
  });

  it("creates a location with every property", async () => {
    const { mcl, locator } = await setup();
    const input = {
      name: "Port of Le Havre",
      description: { en: "Main seaport" },
      latitude: 49.4944,
      longitude: 0.1079,
      address: "Terminal de France",
      postal_code: "76600",
      city: "Le Havre",
      country_code: "FR",
      un_locode: "FRLEH",
      timezone: "Europe/Paris",
    };
    const { after } = await mcl.runCommand(locator, { kind: "create", schema: "location", input });
    expect(after[0]).toMatchObject(input);
    expect(after[0].tags).toEqual([]);
  });

  it("creates a location with a name alone: unset numbers are 0 and unset texts are empty", async () => {
    const { mcl, locator } = await setup();
    const created = await mcl.runCommand(locator, {
      kind: "create",
      schema: "location",
      input: { name: "Plant site" },
    });
    expect(created.after[0]).toMatchObject({
      latitude: 0,
      longitude: 0,
      address: "",
      postal_code: "",
      city: "",
      country_code: "",
      un_locode: "",
      timezone: "",
    });

    const geocoded = await mcl.runCommand(locator, {
      kind: "update",
      schema: "location",
      filters: { id: created.after[0].id },
      input: { latitude: 48.8566, longitude: 2.3522 },
    });
    expect(geocoded.after[0]).toMatchObject({ latitude: 48.8566, longitude: 2.3522 });
  });

  it("refuses a location without any name language", async () => {
    const { mcl, locator } = await setup();
    await expect(
      mcl.runCommand(locator, { kind: "create", schema: "location", input: { name: {} } }),
    ).rejects.toThrow();
  });

  it("refuses a latitude or a longitude out of range, and accepts the bounds", async () => {
    const { mcl, locator } = await setup();
    const create = (input: Record<string, unknown>) =>
      mcl.runCommand(locator, { kind: "create", schema: "location", input: { name: "P", ...input } });
    await expect(create({ latitude: 90.1 })).rejects.toThrow();
    await expect(create({ latitude: -90.1 })).rejects.toThrow();
    await expect(create({ longitude: 180.1 })).rejects.toThrow();
    await expect(create({ longitude: -180.1 })).rejects.toThrow();
    const bounds = await create({ latitude: -90, longitude: 180 });
    expect(bounds.after[0]).toMatchObject({ latitude: -90, longitude: 180 });
  });

  it("refuses a country_code and a un_locode of the wrong format", async () => {
    const { mcl, locator } = await setup();
    const create = (input: Record<string, unknown>) =>
      mcl.runCommand(locator, { kind: "create", schema: "location", input: { name: "P", ...input } });
    for (const country_code of ["fr", "FRA", "F", " FR"]) {
      await expect(create({ country_code })).rejects.toThrow();
    }
    for (const un_locode of ["frleh", "FRLE", "FRLEHX", "FR1EH", "FRL0H", "FRLEH "]) {
      await expect(create({ un_locode })).rejects.toThrow();
    }
    const valid = await create({ country_code: "DE", un_locode: "NLRTM" });
    expect(valid.after[0]).toMatchObject({ country_code: "DE", un_locode: "NLRTM" });
  });

  it("gives an actor no location by default", async () => {
    const { mcl, locator } = await setup();
    const type = await createSiteType(mcl, locator);
    const { after } = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: { name: "Plant", type },
    });
    expect(after[0].location ?? null).toBeNull();
  });

  it("places several actors at one location, lists them in actors, and lets the location change", async () => {
    const { mcl, locator } = await setup();
    const type = await createSiteType(mcl, locator);
    const locations = await mcl.runCommand(locator, {
      kind: "create",
      schema: "location",
      input: [{ name: "Le Havre" }, { name: "Rotterdam" }],
    });
    const [havre, rotterdam] = [locations.after[0].id, locations.after[1].id];
    const actors = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: [
        { name: "Warehouse", type, location: havre },
        { name: "Terminal", type, location: havre },
      ],
    });
    const [warehouse, terminal] = [actors.after[0].id, actors.after[1].id];
    expect(actors.after[0].location).toBe(havre);

    const stored = await mcl.runCommand(locator, { kind: "query", schema: "location", filters: { id: havre } });
    expect([...stored.after[0].actors].sort()).toEqual([warehouse, terminal].sort());

    const moved = await mcl.runCommand(locator, {
      kind: "update",
      schema: "actor",
      filters: { id: terminal },
      input: { location: rotterdam },
    });
    expect(moved.after[0].location).toBe(rotterdam);
    const afterMove = await mcl.runCommand(locator, { kind: "query", schema: "location", filters: { id: havre } });
    expect(afterMove.after[0].actors).toEqual([warehouse]);

    const cleared = await mcl.runCommand(locator, {
      kind: "update",
      schema: "actor",
      filters: { id: warehouse },
      input: { location: null },
    });
    expect(cleared.after[0].location ?? null).toBeNull();
  });

  it("refuses a location that is not an existing location", async () => {
    const { mcl, locator } = await setup();
    const type = await createSiteType(mcl, locator);
    await expect(
      mcl.runCommand(locator, {
        kind: "create",
        schema: "actor",
        input: { name: "Plant", type, location: "missing" },
      }),
    ).rejects.toThrow();
  });

  it("clears the location of its actors when the location is deleted, and keeps the actors", async () => {
    const { mcl, locator } = await setup();
    const type = await createSiteType(mcl, locator);
    const location = (
      await mcl.runCommand(locator, { kind: "create", schema: "location", input: { name: "Le Havre" } })
    ).after[0].id;
    const actor = (
      await mcl.runCommand(locator, {
        kind: "create",
        schema: "actor",
        input: { name: "Warehouse", type, location },
      })
    ).after[0].id;

    await mcl.runCommand(locator, { kind: "delete", schema: "location", filters: { id: location } });

    const stored = await mcl.runCommand(locator, { kind: "query", schema: "actor", filters: { id: actor } });
    expect(stored.after).toHaveLength(1);
    expect(stored.after[0].location ?? null).toBeNull();
  });

  it("declares actor.location as an optional, non-constant relation with the actors inverse", () => {
    const actor = SCHEMAS.schemas.find((s) => s.name === "actor") as {
      properties: {
        name: string;
        type: string;
        mandatory?: boolean;
        constant?: boolean;
        inverse_name?: string;
        inverse_is_array?: boolean;
      }[];
    };
    const location = actor.properties.find((p) => p.name === "location");
    expect(location).toMatchObject({ type: "location", inverse_name: "actors", inverse_is_array: true });
    expect(location?.mandatory).toBeUndefined();
    expect(location?.constant).toBeUndefined();
  });

  it("declares tags once, on annotable, as a unique array of tag", () => {
    const tag = SCHEMAS.scalar_types.find((t) => t.name === "tag") as { extends: string };
    expect(tag.extends).toBe("string");

    const annotable = SCHEMAS.schemas.find((s) => s.name === "annotable") as {
      properties: { name: string; type: string; is_array?: boolean; is_unique?: boolean; min_length?: number }[];
    };
    const tags = annotable.properties.find((p) => p.name === "tags");
    expect(tags).toMatchObject({ type: "tag", is_array: true, is_unique: true });
    expect(tags?.min_length).toBeUndefined();

    for (const schema of SCHEMAS.schemas.filter((s) => s.name !== "annotable")) {
      expect((schema.properties ?? []).map((p) => p.name)).not.toContain("tags");
    }
  });

  it("holds tags on an actor, a flow and an item, none by default", async () => {
    const { mcl, locator } = await setup();
    const actorType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Site" }, domains: ["physical"] },
    });
    const bolt = await createBolt(mcl, locator);
    const bare = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: { name: "Bare", type: actorType.after[0].id },
    });
    expect(bare.after[0].tags).toEqual([]);

    const tagged = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: { name: "Tagged", type: actorType.after[0].id, tags: ["north", "key account"] },
    });
    expect(tagged.after[0].tags).toEqual(["north", "key account"]);

    const flow = await flowBetween(mcl, locator, bare.after[0].id, tagged.after[0].id, bolt, { tags: ["express"] });
    expect(flow.after[0].tags).toEqual(["express"]);

    const itemType = await mcl.runCommand(locator, { kind: "query", schema: "item_type" });
    const item = await mcl.runCommand(locator, {
      kind: "create",
      schema: "item",
      input: { name: "Pallet", type: itemType.after[0].id, tags: ["fragile"] },
    });
    expect(item.after[0].tags).toEqual(["fragile"]);

    const cleared = await mcl.runCommand(locator, {
      kind: "update",
      schema: "actor",
      filters: { id: tagged.after[0].id },
      input: { tags: [] },
    });
    expect(cleared.after[0].tags).toEqual([]);
  });

  it("holds tags on a scope and on every type, none by default", async () => {
    const { mcl, locator } = await setup();
    const create = async (schema: string, input: Record<string, unknown>) =>
      (await mcl.runCommand(locator, { kind: "create", schema, input })).after[0];

    const plain = await create("scope", { name: { en: "Plain" } });
    expect(plain.tags).toEqual([]);

    const scope = await create("scope", { name: { en: "North" }, tags: ["region"] });
    const actorType = await create("actor_type", { name: { en: "Site" }, domains: ["physical"], tags: ["site"] });
    const itemType = await create("item_type", { name: { en: "Part" }, domain: "physical", tags: ["part"] });
    const transformationType = await create("transformation_type", { name: { en: "Assembly" }, tags: ["make"] });

    expect([scope.tags, actorType.tags, itemType.tags, transformationType.tags]).toEqual([
      ["region"],
      ["site"],
      ["part"],
      ["make"],
    ]);
  });

  it("declares bidirectional as a boolean on flow", () => {
    const schema = SCHEMAS.schemas.find((s) => s.name === "flow") as {
      properties: { name: string; type: string }[];
    };
    expect(schema.properties.find((p) => p.name === "bidirectional")).toMatchObject({ type: "boolean" });
  });

  it("refuses two flows between the same two held items with no route, and keeps a flow with no name", async () => {
    const { mcl, locator } = await setup();
    const type = await createSiteType(mcl, locator);
    const bolt = await createBolt(mcl, locator);
    const actors = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: [
        { name: "A", type },
        { name: "B", type },
      ],
    });
    const [a, b] = actors.after.map((actor: any) => actor.id);

    const plain = await flowBetween(mcl, locator, a, b, bolt);
    expect(plain.after[0]).not.toHaveProperty("name");
    await expect(flowBetween(mcl, locator, a, b, bolt)).rejects.toMatchObject({ code: "rule_violation", details: { rule: "flow_unique" } });
    // the other direction links the same two held items the other way round: another flow
    await flowBetween(mcl, locator, b, a, bolt);
  });

  it("holds a flow that is not bidirectional by default and can be made bidirectional", async () => {
    const { mcl, locator } = await setup();
    const actorType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Site" }, domains: ["physical"] },
    });
    const bolt = await createBolt(mcl, locator);
    const actors = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: [
        { name: "A", type: actorType.after[0].id },
        { name: "B", type: actorType.after[0].id },
        { name: "C", type: actorType.after[0].id },
      ],
    });
    const [a, b, c] = actors.after.map((actor: any) => actor.id);

    const plain = await flowBetween(mcl, locator, a, b, bolt);
    expect(plain.after[0].bidirectional).toBe(false);

    const both = await flowBetween(mcl, locator, a, c, bolt, { bidirectional: true });
    expect(both.after[0].bidirectional).toBe(true);

    const changed = await mcl.runCommand(locator, {
      kind: "update",
      schema: "flow",
      filters: { id: plain.after[0].id },
      input: { bidirectional: true },
    });
    expect(changed.after[0].bidirectional).toBe(true);
  });

  async function createSiteType(mcl: any, locator: any): Promise<string> {
    const actorType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Site" }, domains: ["physical"] },
    });
    return actorType.after[0].id;
  }

  it("gives an actor no parent_actor, and a mandatory scope that its type does not default", () => {
    const actor = SCHEMAS.schemas.find((s) => s.name === "actor") as {
      properties: { name: string; mandatory?: boolean; default_value?: unknown }[];
    };
    expect(actor.properties.map((p) => p.name)).not.toContain("parent_actor");
    expect(actor.properties.find((p) => p.name === "scope")).toMatchObject({ mandatory: true });
    expect(actor.properties.find((p) => p.name === "scope")?.default_value).toBeUndefined();
  });

  it("holds the actors of a scope in actors, its lanes in lanes, and the interior of an actor in interior", async () => {
    const { mcl, locator } = await setup();
    const type = await createSiteType(mcl, locator);
    const global = (await mcl.runCommand(locator, { kind: "query", schema: "global_scope" })).after[0];
    const plant = (await mcl.runCommand(locator, { kind: "create", schema: "actor", input: { name: "Plant", type } })).after[0];
    const interior = (await mcl.runCommand(locator, { kind: "create", schema: "scope", input: { name: { en: "Lines" }, owner_actor: plant.id } })).after[0];
    const lane = (await mcl.runCommand(locator, { kind: "create", schema: "scope", input: { name: { en: "Cell" }, parent_scope: interior.id } })).after[0];
    const line = (await mcl.runCommand(locator, { kind: "create", schema: "actor", input: { name: "Line 1", type, scope: lane.id } })).after[0];

    const read = async (schema: string, id: string) => (await mcl.runCommand(locator, { kind: "query", schema, filters: { id } })).after[0];
    expect((await read("actor", plant.id)).interior).toBe(interior.id);
    expect((await read("scope", interior.id)).lanes).toEqual([lane.id]);
    expect((await read("scope", lane.id)).actors).toEqual([line.id]);
    expect((await read("global_scope", global.id)).actors).toEqual([plant.id]);
    // the level of a lane is the interior it sits in, the level of the interior is itself
    expect((await read("scope", lane.id)).level).toBe(interior.id);
    expect((await read("scope", interior.id)).level).toBe(interior.id);
  });




  it("keeps a transformation_type to a name and a description, with no domain", () => {
    const type = SCHEMAS.schemas.find((s) => s.name === "transformation_type") as { properties: { name: string }[] };
    expect(type.properties.map((p) => p.name)).toEqual(["name", "description"]);
  });

  it("creates a transformation_type with a generated id", async () => {
    const { mcl, locator } = await setup();
    const { after } = await mcl.runCommand(locator, {
      kind: "create",
      schema: "transformation_type",
      input: { name: { en: "Assembly", fr: "Assemblage" } },
    });
    expect(after[0]).toMatchObject({ name: { en: "Assembly", fr: "Assemblage" } });
    expect(typeof after[0].id).toBe("string");
    expect(after[0].id).not.toBe("");
  });

  it("refuses a transformation_type without any name language", async () => {
    const { mcl, locator } = await setup();
    await expect(
      mcl.runCommand(locator, { kind: "create", schema: "transformation_type", input: { name: {} } }),
    ).rejects.toThrow();
  });

  it("gives a transformation a mandatory, constant type", async () => {
    const { mcl, locator } = await setup();
    const siteType = await createSiteType(mcl, locator);
    const actor = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: { name: "Plant", type: siteType },
    });
    const types = await mcl.runCommand(locator, {
      kind: "create",
      schema: "transformation_type",
      input: [{ name: { en: "Assembly" } }, { name: { en: "Repair" } }],
    });
    const [assembly, repair] = [types.after[0].id, types.after[1].id];

    await expect(
      mcl.runCommand(locator, {
        kind: "create",
        schema: "transformation",
        input: { name: "Build", actor: actor.after[0].id },
      }),
    ).rejects.toThrow();
    await expect(
      mcl.runCommand(locator, {
        kind: "create",
        schema: "transformation",
        input: { name: "Build", actor: actor.after[0].id, type: "missing" },
      }),
    ).rejects.toThrow();

    const created = await mcl.runCommand(locator, {
      kind: "create",
      schema: "transformation",
      input: { name: "Build", actor: actor.after[0].id, type: assembly },
    });
    expect(created.after[0].type).toBe(assembly);

    await expect(
      mcl.runCommand(locator, {
        kind: "update",
        schema: "transformation",
        filters: { id: created.after[0].id },
        input: { type: repair },
      }),
    ).rejects.toThrow();

    const assemblyType = await mcl.runCommand(locator, {
      kind: "query",
      schema: "transformation_type",
      filters: { id: assembly },
    });
    expect(assemblyType.after[0].transformations).toEqual([created.after[0].id]);
  });

  const ANNOTATED = [
    "actor_type",
    "item_type",
    "actor",
    "flow",
    "item",
    "item_at_actor",
    "transformation_type",
    "transformation",
    "transformation_line",
    "conversion",
    "scope",
    "location",
  ];

  it("makes every SCFLOW schema extend annotable, which owns the notes and holds the tags", () => {
    const annotable = SCHEMAS.schemas.find((s) => s.name === "annotable") as Record<string, unknown>;
    expect(annotable.extends).toBeUndefined();
    expect(annotable.properties).toEqual([{ name: "tags", type: "tag", is_array: true, is_unique: true }]);
    for (const name of ANNOTATED) {
      expect(SCHEMAS.schemas.find((s) => s.name === name)).toMatchObject({ extends: "annotable" });
    }
    expect(SCHEMAS.schemas.find((s) => s.name === "note")).toMatchObject({
      properties: [
        { name: "annotated", type: "annotable", owner: true, inverse_name: "notes", inverse_is_array: true },
        { name: "content", type: "localized_markdown", min_length: 1 },
      ],
    });
  });

  it("lists the notes of an actor and of a scope, whatever their schema", async () => {
    const { mcl, locator } = await setup();
    const type = await createSiteType(mcl, locator);
    const actor = (
      await mcl.runCommand(locator, { kind: "create", schema: "actor", input: { name: "Plant", type } })
    ).after[0].id;
    const scope = (
      await mcl.runCommand(locator, { kind: "create", schema: "scope", input: { name: { en: "Make" } } })
    ).after[0].id;
    // an inverse with no referrer reads as absent or empty
    expect(
      (await mcl.runCommand(locator, { kind: "query", schema: "actor", filters: { id: actor } })).after[0].notes ?? [],
    ).toEqual([]);

    const onActor = await mcl.runCommand(locator, {
      kind: "create",
      schema: "note",
      input: { annotated: actor, content: { en: "Closed in August", fr: "Fermé en août" } },
    });
    const onScope = await mcl.runCommand(locator, {
      kind: "create",
      schema: "note",
      input: { annotated: scope, content: { en: "Lane of the plants" } },
    });
    expect(onActor.after[0]).toMatchObject({ annotated: actor, content: { en: "Closed in August", fr: "Fermé en août" } });
    expect((await mcl.runCommand(locator, { kind: "query", schema: "actor", filters: { id: actor } })).after[0].notes).toEqual(
      [onActor.after[0].id],
    );
    expect((await mcl.runCommand(locator, { kind: "query", schema: "scope", filters: { id: scope } })).after[0].notes).toEqual(
      [onScope.after[0].id],
    );
  });

  it("refuses a note without any content language", async () => {
    const { mcl, locator } = await setup();
    const scope = (
      await mcl.runCommand(locator, { kind: "create", schema: "scope", input: { name: { en: "Make" } } })
    ).after[0].id;
    await expect(
      mcl.runCommand(locator, { kind: "create", schema: "note", input: { annotated: scope, content: {} } }),
    ).rejects.toThrow();
  });

  it("deletes the notes of an entity and of everything it owns with the entity", async () => {
    const { mcl, locator } = await setup();
    const create = async (schema: string, input: Record<string, unknown>): Promise<string> =>
      (await mcl.runCommand(locator, { kind: "create", schema, input })).after[0].id as string;
    const actorType = await create("actor_type", { name: { en: "Site" }, domains: ["physical"] });
    const itemType = await create("item_type", { name: { en: "Pallet" }, domain: "physical" });
    const transformationType = await create("transformation_type", { name: { en: "Assembly" } });
    const actor = await create("actor", { name: "Plant", type: actorType });
    const item = await create("item", { name: "Pallet", type: itemType });
    const held = await create("item_at_actor", { actor, item });
    const transformation = await create("transformation", { name: "Build", actor, type: transformationType });
    const line = await create("transformation_line", { transformation, held_item: held, role: "consumed" });
    const addNote = (annotated: string) => create("note", { annotated, content: { en: "n" } });
    const kept = await addNote(item);
    await addNote(actor);
    await addNote(held);
    await addNote(transformation);
    await addNote(line);

    await mcl.runCommand(locator, { kind: "delete", schema: "actor", filters: { id: actor }, cascade: true });

    const left = await mcl.runCommand(locator, { kind: "query", schema: "note" });
    expect(left.after.map((n: { id: string }) => n.id)).toEqual([kept]);
  });

  it("refuses a duplicate tag on create and on update, and keeps the stored tags", async () => {
    const { mcl, locator } = await setup();
    const actorType = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor_type",
      input: { name: { en: "Site" }, domains: ["physical"] },
    });
    await expect(
      mcl.runCommand(locator, {
        kind: "create",
        schema: "actor",
        input: { name: "A", type: actorType.after[0].id, tags: ["x", "x"] },
      }),
    ).rejects.toThrow(/more than once/);

    const actor = await mcl.runCommand(locator, {
      kind: "create",
      schema: "actor",
      input: { name: "B", type: actorType.after[0].id, tags: ["x", "y"] },
    });
    await expect(
      mcl.runCommand(locator, {
        kind: "update",
        schema: "actor",
        filters: { id: actor.after[0].id },
        input: { tags: ["y", "z", "y"] },
      }),
    ).rejects.toThrow(/more than once/);

    const stored = await mcl.runCommand(locator, { kind: "query", schema: "actor", filters: { id: actor.after[0].id } });
    expect(stored.after[0].tags).toEqual(["x", "y"]);
  });

  it("refuses a duplicate tag on a scope, whatever the schema that carries it", async () => {
    const { mcl, locator } = await setup();
    await expect(
      mcl.runCommand(locator, {
        kind: "create",
        schema: "scope",
        input: { name: { en: "North" }, tags: ["a", "b", "a"] },
      }),
    ).rejects.toThrow(/more than once/);
  });
});
