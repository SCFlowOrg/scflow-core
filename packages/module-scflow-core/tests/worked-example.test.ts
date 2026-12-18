import { describe, expect, it } from "vitest";
import { setupActions } from "./actions-helpers.js";

/**
 * The worked example of `docs/spec/flow-model.md`, Worked Example: the plant `Lyon` has an interior with two lines,
 * two suppliers deliver `Part A`, and the plant holds it twice (two held items) or once (one held item).
 */
async function plant() {
  const ctx = await setupActions();
  const { run } = ctx;
  await run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
  await run("scflow/create_item_type", { name: "Component", domain: "physical" });
  await run("scflow/create_item", { name: "Part A", type: "Component" });
  await run("scflow/create_actor", { name: "Supplier 1", type: "Site" });
  await run("scflow/create_actor", { name: "Supplier 2", type: "Site" });
  await run("scflow/create_actor", { name: "Lyon", type: "Site" });
  await run("scflow/create_scope", { name: "Lyon lines", owner_actor: "Lyon" });
  await run("scflow/create_actor", { name: "Line 1", type: "Site", scope: "Lyon lines" });
  await run("scflow/create_actor", { name: "Line 2", type: "Site", scope: "Lyon lines" });
  // each supplier is a source of the part, each line a demand for it
  for (const actor of ["Supplier 1", "Supplier 2"]) await run("scflow/add_source", { actor, item: "Part A" });
  for (const actor of ["Line 1", "Line 2"]) await run("scflow/add_demand", { actor, item: "Part A" });
  return ctx;
}

const flow = (run: Awaited<ReturnType<typeof plant>>["run"], params: Record<string, unknown>) =>
  run("scflow/create_flow", { item: "Part A", ...params });

describe("the worked example of interiors and the held items of their owner", () => {
  it("each supplier feeds one line: the plant holds the part twice, and each of its two held items is judged on its own", async () => {
    const { run, query } = await plant();

    await flow(run, { source: "Supplier 1", destination: "Lyon", destination_name: "for Line 1" });
    await flow(run, { source: "Supplier 2", destination: "Lyon", destination_name: "for Line 2" });
    await flow(run, { source: "Lyon", source_name: "for Line 1", destination: "Line 1" });
    await flow(run, { source: "Lyon", source_name: "for Line 2", destination: "Line 2" });

    const held = (await query("item_at_actor")).filter((record) => record.name !== "");
    expect(held.map((record) => record.name).sort()).toEqual(["for Line 1", "for Line 2"]);
    expect((await query("flow")).length).toBe(4);
    // the two held items of the plant have an entry and an exit, and so do the suppliers and the lines: nothing is open
    expect((await run<any>("scflow/inspect_balance", {})).open).toEqual([]);
  });

  it("both suppliers feed both lines: the plant holds the part once, a single held item", async () => {
    const { run, query } = await plant();

    await flow(run, { source: "Supplier 1", destination: "Lyon" });
    await flow(run, { source: "Supplier 2", destination: "Lyon" });
    await flow(run, { source: "Lyon", destination: "Line 1" });
    await flow(run, { source: "Lyon", destination: "Line 2" });

    const lyon = (await query("actor", { name: "Lyon" }))[0];
    expect(await query("item_at_actor", { actor: lyon.id })).toHaveLength(1);
    expect((await run<any>("scflow/inspect_balance", {})).open).toEqual([]);
  });

  it("judges each held item of the plant on its own: one with no exit is reported, the other one is not", async () => {
    const { run } = await plant();

    await flow(run, { source: "Supplier 1", destination: "Lyon", destination_name: "for Line 1" });
    await flow(run, { source: "Supplier 2", destination: "Lyon", destination_name: "for Line 2" });
    await flow(run, { source: "Lyon", source_name: "for Line 1", destination: "Line 1" });

    const { open } = await run<any>("scflow/inspect_balance", {});
    expect(open).toHaveLength(2);
    expect(open).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ actor: "Lyon", item: "Part A", name: "for Line 2", missing: ["exit"] }),
        expect.objectContaining({ actor: "Line 2", item: "Part A", missing: ["entry"] }),
      ]),
    );
  });

  it("refuses a flow from Supplier 1 straight to Line 1, which are in different levels, and writes nothing", async () => {
    const { run, query } = await plant();

    await expect(flow(run, { source: "Supplier 1", destination: "Line 1" })).rejects.toMatchObject({
      code: "rule_violation",
      details: { rule: "flow_stays_in_level" },
    });

    expect(await query("flow")).toHaveLength(0);
    expect((await query("item_at_actor")).filter((record) => record.actor !== undefined && record.name === "")).toHaveLength(4);
  });
});
