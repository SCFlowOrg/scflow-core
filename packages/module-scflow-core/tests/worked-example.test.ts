import { describe, expect, it } from "vitest";
import { setupActions } from "./actions-helpers.js";

/**
 * The worked example of `docs/spec/flow-model.md`, Worked Example: the plant `Lyon` receives `Part A` from two
 * suppliers, one of them for quality control first, assembles `Pump` and ships it to a customer.
 */
async function lyon() {
  const ctx = await setupActions();
  const { run } = ctx;
  await run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
  await run("scflow/create_item_type", { name: "Component", domain: "physical" });
  await run("scflow/create_item", { name: "Part A", type: "Component" });
  await run("scflow/create_item", { name: "Pump", type: "Component" });
  for (const name of ["Supplier 1", "Supplier 2", "Lyon", "Customer 1"]) await run("scflow/create_actor", { name, type: "Site" });
  for (const actor of ["Supplier 1", "Supplier 2"]) await run("scflow/add_source", { holder: actor, item: "Part A" });
  await run("scflow/add_demand", { holder: "Customer 1", item: "Pump" });
  await run("scflow/create_flow", { source: "Supplier 1", destination: "Lyon", item: "Part A" });
  await run("scflow/create_flow", { source: "Supplier 2", destination: "Lyon", item: "Part A", destination_name: "to inspect" });
  await run("scflow/create_transformation_type", { name: "Assembly" });
  await run("scflow/define_process", { holder: "Lyon", transformation_type: "Assembly", name: "Assemble", consumed_items: ["Part A"], produced_items: ["Pump"] });
  await run("scflow/create_flow", { source: "Lyon", destination: "Customer 1", item: "Pump" });
  return ctx;
}

describe("the worked example of a plant drawn with its held items", () => {
  it("closes the balance with a transformation between two held items of the plant", async () => {
    const { run, query } = await lyon();

    await run("scflow/define_process", {
      holder: "Lyon", transformation_type: "Release", name: "Release",
      consumed_items: ["Part A"], consumed_names: ["to inspect"], produced_items: ["Part A"],
    });

    expect(await query("transformation")).toHaveLength(2);
    expect((await run<any>("scflow/inspect_balance", {})).open).toEqual([]);
  });

  it("judges each held item of the plant on its own: the one with no exit is reported", async () => {
    const { run } = await lyon();

    const { open } = await run<any>("scflow/inspect_balance", {});

    expect(open).toEqual([expect.objectContaining({ holder: "Lyon", item: "Part A", name: "to inspect", missing: ["exit"] })]);
  });
});
