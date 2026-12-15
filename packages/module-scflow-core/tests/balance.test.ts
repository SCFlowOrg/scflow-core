import { describe, expect, it } from "vitest";
import { balanceOf, type BalanceNetwork } from "../src/index.js";

/** The balance of held items, `docs/spec/implementation.md`, Balance Of Held Items. */

const empty: BalanceNetwork = { heldItems: [], flows: [], lines: [], conversions: [], sources: [], demands: [] };

/** Actors A and B hold the item X as the records `ax` and `bx`. */
const held = (actor: string, item: string) => ({ id: `${actor}${item}`.toLowerCase(), actor, item });

describe("balanceOf", () => {
  it("reports a held item with no entry and no exit as missing both", () => {
    const network = { ...empty, heldItems: [held("A", "X")] };

    expect(balanceOf(network)).toEqual([{ id: "ax", actor: "A", item: "X", missing: ["entry", "exit"] }]);
  });

  it("reports nothing for a network with no held item", () => {
    expect(balanceOf(empty)).toEqual([]);
  });

  it("counts a flow as the exit of its source and the entry of its destination", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("B", "X")],
      flows: [{ source: "A", destination: "B", item: "X" }],
    };

    expect(balanceOf(network)).toEqual([
      { id: "ax", actor: "A", item: "X", missing: ["entry"] },
      { id: "bx", actor: "B", item: "X", missing: ["exit"] },
    ]);
  });

  it("counts a bidirectional flow as an entry and an exit at both ends", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("B", "X")],
      flows: [{ source: "A", destination: "B", item: "X", bidirectional: true }],
    };

    expect(balanceOf(network)).toEqual([]);
  });

  it("ignores a flow with no item, and a flow of another item", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("B", "X")],
      flows: [
        { source: "A", destination: "B" },
        { source: "A", destination: "B", item: "Y" },
      ],
    };

    expect(balanceOf(network).map((open) => open.missing)).toEqual([["entry", "exit"], ["entry", "exit"]]);
  });

  it("counts a produce line as an entry and a consume line as an exit", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("A", "Y")],
      lines: [
        { held_item: "ax", role: "consumed" },
        { held_item: "ay", role: "produced" },
      ],
    };

    expect(balanceOf(network)).toEqual([
      { id: "ax", actor: "A", item: "X", missing: ["entry"] },
      { id: "ay", actor: "A", item: "Y", missing: ["exit"] },
    ]);
  });

  it("counts the target of a conversion as an entry and its origin as an exit, at its actor only", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("A", "Y"), held("B", "X")],
      conversions: [{ actor: "A", from_item: "X", to_item: "Y" }],
    };

    expect(balanceOf(network)).toEqual([
      { id: "ax", actor: "A", item: "X", missing: ["entry"] },
      { id: "ay", actor: "A", item: "Y", missing: ["exit"] },
      { id: "bx", actor: "B", item: "X", missing: ["entry", "exit"] },
    ]);
  });

  it("counts a source as an entry and a demand as an exit", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("B", "X")],
      sources: [{ held_item: "ax" }],
      demands: [{ held_item: "bx" }],
      flows: [{ source: "A", destination: "B", item: "X" }],
    };

    expect(balanceOf(network)).toEqual([]);
  });

  it("closes a customer that is the demand of a product and the source of its empty boxes", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("Mill", "Pasta"), held("Shop", "Pasta"), held("Shop", "Box"), held("Recycler", "Box")],
      sources: [{ held_item: "millpasta" }, { held_item: "shopbox" }],
      demands: [{ held_item: "shoppasta" }, { held_item: "recyclerbox" }],
      flows: [
        { source: "Mill", destination: "Shop", item: "Pasta" },
        { source: "Shop", destination: "Recycler", item: "Box" },
      ],
    };

    expect(balanceOf(network)).toEqual([]);
  });

  it("does not need several sources: one is enough, and so are two", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X")],
      sources: [{ held_item: "ax" }, { held_item: "ax" }],
      demands: [{ held_item: "ax" }],
    };

    expect(balanceOf(network)).toEqual([]);
  });

  it("judges a parent and its child on their own, linked by an ordinary flow", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("Plant", "X"), held("Line", "X")],
      sources: [{ held_item: "plantx" }],
      demands: [{ held_item: "linex" }],
      flows: [{ source: "Plant", destination: "Line", item: "X" }],
    };

    expect(balanceOf(network)).toEqual([]);
  });

  it("restricts the answer to the given actors, and still reads the whole network", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("B", "X")],
      flows: [{ source: "A", destination: "B", item: "X" }],
    };

    expect(balanceOf(network, { actors: new Set(["B"]) })).toEqual([{ id: "bx", actor: "B", item: "X", missing: ["exit"] }]);
  });
});
