import { describe, expect, it } from "vitest";
import { balanceOf, type BalanceNetwork } from "../src/index.js";

/** The balance of held items, `docs/spec/implementation.md`, Balance Of Held Items. */

const empty: BalanceNetwork = { heldItems: [], flows: [], lines: [], conversions: [], sources: [], demands: [] };

/** Actors A and B hold the item X as the records `ax` and `bx`. */
const held = (holder: string, item: string) => ({ id: `${holder}${item}`.toLowerCase(), holder, item });

describe("balanceOf", () => {
  it("reports a held item with no entry and no exit as missing both", () => {
    const network = { ...empty, heldItems: [held("A", "X")] };

    expect(balanceOf(network)).toEqual([{ id: "ax", holder: "A", item: "X", missing: ["entry", "exit"] }]);
  });

  it("reports nothing for a network with no held item", () => {
    expect(balanceOf(empty)).toEqual([]);
  });

  it("counts a flow as the exit of its source and the entry of its destination", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("B", "X")],
      flows: [{ from_held_item: "ax", to_held_item: "bx" }],
    };

    expect(balanceOf(network)).toEqual([
      { id: "ax", holder: "A", item: "X", missing: ["entry"] },
      { id: "bx", holder: "B", item: "X", missing: ["exit"] },
    ]);
  });

  it("counts a bidirectional flow as an entry and an exit at both ends", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("B", "X")],
      flows: [{ from_held_item: "ax", to_held_item: "bx", bidirectional: true }],
    };

    expect(balanceOf(network)).toEqual([]);
  });

  it("ignores a flow between the held items of other items", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("B", "X")],
      flows: [
        { from_held_item: "az", to_held_item: "bz" },
        { from_held_item: "ay", to_held_item: "by" },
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
      { id: "ax", holder: "A", item: "X", missing: ["entry"] },
      { id: "ay", holder: "A", item: "Y", missing: ["exit"] },
    ]);
  });

  it("counts the target of a conversion as an entry and its origin as an exit, for these two held items only", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("A", "Y"), held("B", "X")],
      conversions: [{ from_held_item: "ax", to_held_item: "ay" }],
    };

    expect(balanceOf(network)).toEqual([
      { id: "ax", holder: "A", item: "X", missing: ["entry"] },
      { id: "ay", holder: "A", item: "Y", missing: ["exit"] },
      { id: "bx", holder: "B", item: "X", missing: ["entry", "exit"] },
    ]);
  });

  it("counts a source as an entry and a demand as an exit", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("B", "X")],
      sources: [{ held_item: "ax" }],
      demands: [{ held_item: "bx" }],
      flows: [{ from_held_item: "ax", to_held_item: "bx" }],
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
        { from_held_item: "millpasta", to_held_item: "shoppasta" },
        { from_held_item: "shopbox", to_held_item: "recyclerbox" },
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

  it("judges an actor and an actor of its interior on their own, linked by an ordinary flow", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("Plant", "X"), held("Line", "X")],
      sources: [{ held_item: "plantx" }],
      demands: [{ held_item: "linex" }],
      flows: [{ from_held_item: "plantx", to_held_item: "linex" }],
    };

    expect(balanceOf(network)).toEqual([]);
  });

  it("restricts the answer to the given actors, and still reads the whole network", () => {
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [held("A", "X"), held("B", "X")],
      flows: [{ from_held_item: "ax", to_held_item: "bx" }],
    };

    expect(balanceOf(network, { holders: new Set(["B"]) })).toEqual([{ id: "bx", holder: "B", item: "X", missing: ["exit"] }]);
  });

  it("judges each held item on its own, so that two held items of one item at one plant are two judgements", () => {
    // the plant holds the part twice: through the first held item it only receives, through the second it only ships
    const plantHeld = (name: string) => ({ id: `plant${name}`, holder: "Plant", item: "X", name });
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [plantHeld("in"), plantHeld("out"), held("Supplier", "X"), held("Client", "X")],
      flows: [
        { from_held_item: "supplierx", to_held_item: "plantin" },
        { from_held_item: "plantout", to_held_item: "clientx" },
      ],
      sources: [{ held_item: "supplierx" }],
      demands: [{ held_item: "clientx" }],
    };

    // each held item misses what the other one has: nothing flows through the plant between them
    expect(balanceOf(network)).toEqual([
      { id: "plantin", holder: "Plant", item: "X", missing: ["exit"] },
      { id: "plantout", holder: "Plant", item: "X", missing: ["entry"] },
    ]);
  });

  it("counts a conversion for the held item it links and not for the other held items of the same item", () => {
    const stock = (name: string) => ({ id: `plant${name}`, holder: "Plant", item: "X", name });
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [stock("available"), stock("quarantine"), held("Supplier", "X")],
      flows: [{ from_held_item: "supplierx", to_held_item: "plantavailable" }],
      conversions: [{ from_held_item: "plantavailable", to_held_item: "plantquarantine" }],
      sources: [{ held_item: "supplierx" }],
    };

    // the available stock is left by the conversion and reached by the flow; the quarantine is reached, and never left
    expect(balanceOf(network)).toEqual([{ id: "plantquarantine", holder: "Plant", item: "X", missing: ["exit"] }]);
  });

  it("closes the two held items of a plant once a conversion turns the one into the other", () => {
    const at = (item: string) => ({ id: `plant${item}`.toLowerCase(), holder: "Plant", item });
    const network: BalanceNetwork = {
      ...empty,
      heldItems: [at("X"), at("Y"), held("Supplier", "X"), held("Client", "Y")],
      flows: [
        { from_held_item: "supplierx", to_held_item: "plantx" },
        { from_held_item: "planty", to_held_item: "clienty" },
      ],
      conversions: [{ from_held_item: "plantx", to_held_item: "planty" }],
      sources: [{ held_item: "supplierx" }],
      demands: [{ held_item: "clienty" }],
    };

    expect(balanceOf(network)).toEqual([]);
  });
});
