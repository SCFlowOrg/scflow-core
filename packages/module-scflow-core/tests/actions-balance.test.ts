import { describe, expect, it } from "vitest";
import { ACTIONS } from "../src/index.js";
import { setupActions as setup } from "./actions-helpers.js";

/**
 * A mill that supplies pasta to a shop, with the shop a customer of pasta and the source of its
 * empty boxes. The network is built in the order of the spec: nothing is closed until it is declared.
 */
async function world() {
  const ctx = await setup();
  const { run } = ctx;
  await run("scflow/create_scope", { type: "Region", name: "Supply" });
  await run("scflow/create_scope", { type: "Region", name: "Retail" });
  await run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
  await run("scflow/create_actor", { name: "Mill", type: "Site", scope: "Supply" });
  await run("scflow/create_actor", { name: "Shop", type: "Site", scope: "Retail" });
  await run("scflow/create_item_type", { name: "Good", domain: "physical" });
  await run("scflow/create_item", { name: "Pasta", type: "Good" });
  await run("scflow/create_item", { name: "Empty box", type: "Good" });
  await run("scflow/create_flow", { source: "Mill", destination: "Shop", item: "Pasta" });
  return ctx;
}

const labels = (result: { open: { actor: string; item: string }[] }) =>
  result.open.map((entry) => `${entry.actor}/${entry.item}`).sort();

describe("scflow/inspect_balance", () => {
  it("is a read action registered in ACTIONS", () => {
    const action = ACTIONS.find((candidate) => candidate.id === "scflow/inspect_balance");

    expect(action).toBeDefined();
    expect(action?.kind).toBe("read");
    expect(action?.writes).toEqual([]);
  });

  it("reports the ends of a flow that are not declared, by name, with a hint", async () => {
    const { run } = await world();

    const result = await run("scflow/inspect_balance", {});

    expect(result.balanced).toBe(false);
    expect(labels(result)).toEqual(["Mill/Pasta", "Shop/Pasta"]);
    const mill = result.open.find((entry: any) => entry.actor === "Mill");
    expect(mill).toMatchObject({ item: "Pasta", missing: ["entry"] });
    expect(mill.hint).toMatch(/scflow\/add_source/);
    const shop = result.open.find((entry: any) => entry.actor === "Shop");
    expect(shop).toMatchObject({ item: "Pasta", missing: ["exit"] });
    expect(shop.hint).toMatch(/scflow\/add_demand/);
    expect(result.counts).toEqual({ heldItems: 2, open: 2, missingEntry: 1, missingExit: 1 });
  });

  it("is balanced once the supplier has a source and the customer a demand", async () => {
    const { run } = await world();
    await run("scflow/add_source", { actor: "Mill", item: "Pasta" });
    await run("scflow/add_demand", { actor: "Shop", item: "Pasta" });

    const result = await run("scflow/inspect_balance", {});

    expect(result).toEqual({
      balanced: true,
      counts: { heldItems: 2, open: 0, missingEntry: 0, missingExit: 0 },
      open: [],
    });
  });

  it("reports a held item with neither an entry nor an exit with both lacks", async () => {
    const { run } = await world();
    await run("scflow/hold_item", { actor: "Shop", item: "Empty box" });

    const result = await run("scflow/inspect_balance", {});

    const box = result.open.find((entry: any) => entry.item === "Empty box");
    expect(box).toMatchObject({ actor: "Shop", missing: ["entry", "exit"] });
    expect(box.hint).toMatch(/scflow\/add_source/);
    expect(box.hint).toMatch(/scflow\/add_demand/);
    expect(result.counts).toMatchObject({ heldItems: 3, open: 3, missingEntry: 2, missingExit: 2 });
  });

  it("closes a customer that is the demand of a product and the source of its empty boxes", async () => {
    const { run } = await world();
    await run("scflow/create_actor", { name: "Recycler", type: "Site" });
    await run("scflow/create_flow", { source: "Shop", destination: "Recycler", item: "Empty box" });
    await run("scflow/add_source", { actor: "Mill", item: "Pasta" });
    await run("scflow/add_demand", { actor: "Shop", item: "Pasta" });
    await run("scflow/add_source", { actor: "Shop", item: "Empty box" });
    await run("scflow/add_demand", { actor: "Recycler", item: "Empty box" });

    const result = await run("scflow/inspect_balance", {});

    expect(result.balanced).toBe(true);
  });

  it("takes a transformation and a conversion as an entry and an exit", async () => {
    const { run } = await world();
    await run("scflow/create_transformation_type", { name: "Eating" });
    await run("scflow/create_transformation", { actor: "Shop", type: "Eating", name: "Unpack" });
    const pasta = await run("scflow/hold_item", { actor: "Shop", item: "Pasta" });
    const box = await run("scflow/hold_item", { actor: "Shop", item: "Empty box" });
    await run("scflow/connect_transformation_line", { transformation: "Unpack", held_item: pasta.id, role: "consumed" });
    await run("scflow/connect_transformation_line", { transformation: "Unpack", held_item: box.id, role: "produced" });
    await run("scflow/add_source", { actor: "Mill", item: "Pasta" });
    await run("scflow/add_demand", { actor: "Shop", item: "Empty box" });

    const result = await run("scflow/inspect_balance", {});

    expect(result.balanced).toBe(true);
  });

  it("restricts the answer to a scope", async () => {
    const { run } = await world();

    const result = await run("scflow/inspect_balance", { scope: "Retail" });

    expect(labels(result)).toEqual(["Shop/Pasta"]);
    expect(result.counts).toEqual({ heldItems: 1, open: 1, missingEntry: 0, missingExit: 1 });
  });

  it("restricts the answer to an actor, still reading the flows of the whole network", async () => {
    const { run } = await world();
    await run("scflow/add_demand", { actor: "Shop", item: "Pasta" });

    const result = await run("scflow/inspect_balance", { actor: "Shop" });

    expect(result).toMatchObject({ balanced: true, counts: { heldItems: 1, open: 0 } });
  });

  it("refuses a scope and an actor given together, and an unknown one", async () => {
    const { run } = await world();

    await expect(run("scflow/inspect_balance", { scope: "Retail", actor: "Shop" })).rejects.toThrow();
    await expect(run("scflow/inspect_balance", { actor: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
    await expect(run("scflow/inspect_balance", { scope: "Ghost" })).rejects.toThrow(/(designates|names) no instance/);
  });

  it("gives a qualified reference when two actors share a name", async () => {
    const { run } = await setup();
    await run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
    await run("scflow/create_actor", { name: "Lyon", type: "Site" });
    await run("scflow/create_actor", { name: "Paris", type: "Site" });
    await run("scflow/create_scope", { name: "Inside Lyon", owner_actor: "Lyon" });
    await run("scflow/create_scope", { name: "Inside Paris", owner_actor: "Paris" });
    await run("scflow/create_actor", { name: "Line 1", type: "Site", scope: "Inside Lyon" });
    await run("scflow/create_actor", { name: "Line 1", type: "Site", scope: "Inside Paris" });
    await run("scflow/create_item_type", { name: "Good", domain: "physical" });
    await run("scflow/create_item", { name: "Pasta", type: "Good" });
    await run("scflow/hold_item", { actor: "Lyon / Line 1", item: "Pasta" });

    const result = await run("scflow/inspect_balance", {});

    expect(result.open[0].actor).toBe("Lyon / Line 1");
  });

  it("changes nothing", async () => {
    const { run, query } = await world();
    const before = [await query("item_at_actor"), await query("source"), await query("demand")].map((rows) => rows.length);

    await run("scflow/inspect_balance", {});

    expect([await query("item_at_actor"), await query("source"), await query("demand")].map((rows) => rows.length)).toEqual(before);
  });
});
