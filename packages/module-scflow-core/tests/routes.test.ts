import { describe, expect, it } from "vitest";
import { addDurations, leadTimeOnRoute } from "../src/index.js";

/** The lead time of a flow on a route, `docs/spec/implementation.md`, Lead Time Of A Flow. */

describe("addDurations", () => {
  it("sums ISO 8601 durations component by component, with no calendar", () => {
    expect(addDurations(["P1D", "PT12H"])).toBe("P1DT12H");
    expect(addDurations(["PT45M", "PT45M"])).toBe("PT90M");
    expect(addDurations(["P1M", "P2W", "P3D", "PT1.5S", "PT0.25S"])).toBe("P1M2W3DT1.75S");
  });

  it("gives PT0S for no duration, and refuses what is not a duration", () => {
    expect(addDurations([])).toBe("PT0S");
    expect(() => addDurations(["2 days"])).toThrow(/ISO 8601/);
    expect(() => addDurations(["P"])).toThrow(/ISO 8601/);
  });
});

describe("leadTimeOnRoute", () => {
  // A round trip A, B, C, A.
  const roundTrip = [
    { actor: "A" },
    { actor: "B", time: "P1D" },
    { actor: "C", time: "P1DT6H" },
    { actor: "A", time: "P2DT8H" },
  ];

  it("subtracts the time of the first stop of the source from that of the next stop of the destination", () => {
    expect(leadTimeOnRoute(roundTrip, "A", "B", false)).toEqual({ direction: "forward", from_index: 0, to_index: 1, lead_time: "P1D" });
    expect(leadTimeOnRoute(roundTrip, "A", "C", false)?.lead_time).toBe("P1DT6H");
    expect(leadTimeOnRoute(roundTrip, "B", "A", false)).toMatchObject({ from_index: 1, to_index: 3, lead_time: "P1DT8H" });
    expect(leadTimeOnRoute(roundTrip, "B", "C", false)?.lead_time).toBe("PT6H");
  });

  it("writes a difference in days, hours, minutes and seconds", () => {
    const stops = [{ actor: "A", time: "PT20H" }, { actor: "B", time: "P1WT90M" }, { actor: "C", time: "P1WT90M" }];
    expect(leadTimeOnRoute(stops, "A", "B", false)?.lead_time).toBe("P6DT5H30M");
    expect(leadTimeOnRoute(stops, "B", "C", false)?.lead_time).toBe("PT0S");
  });

  it("finds no path against the order of the stops of a one-way route", () => {
    expect(leadTimeOnRoute(roundTrip, "C", "B", false)).toBeUndefined();
    expect(leadTimeOnRoute(roundTrip, "A", "D", false)).toBeUndefined();
  });

  it("starts or ends at a named stop", () => {
    const twice = [{ actor: "A" }, { actor: "B", time: "PT1H" }, { actor: "A", time: "PT3H" }, { actor: "B", time: "PT7H" }];
    expect(leadTimeOnRoute(twice, "A", "B", false, { from_index: 2 })).toMatchObject({ from_index: 2, to_index: 3, lead_time: "PT4H" });
    expect(leadTimeOnRoute(twice, "A", "B", false, { to_index: 3 })).toMatchObject({ from_index: 0, to_index: 3, lead_time: "PT7H" });
    expect(leadTimeOnRoute(twice, "A", "B", false, { from_index: 2, to_index: 1 })).toBeUndefined();
    expect(leadTimeOnRoute(twice, "A", "B", true, { from_index: 2, to_index: 1 })).toMatchObject({ direction: "reverse", lead_time: "PT2H" });
  });

  it("mirrors the outbound times on the way back while no stop has a reverse time", () => {
    const shuttle = [{ actor: "A" }, { actor: "B", time: "P1D" }, { actor: "C", time: "P1DT6H" }];
    expect(leadTimeOnRoute(shuttle, "C", "A", true)).toEqual({ direction: "reverse", from_index: 2, to_index: 0, lead_time: "P1DT6H" });
    expect(leadTimeOnRoute(shuttle, "B", "A", true)?.lead_time).toBe("P1D");
  });

  it("uses the reverse times only once a stop has one, counted from the last stop", () => {
    const shuttle = [{ actor: "A", reverse_time: "P3D" }, { actor: "B", time: "P1D" }, { actor: "C", time: "P2D" }];
    expect(leadTimeOnRoute(shuttle, "C", "A", true)?.lead_time).toBe("P3D");
    expect(leadTimeOnRoute(shuttle, "B", "A", true)?.lead_time).toBeNull();
    expect(leadTimeOnRoute(shuttle, "A", "C", true)?.lead_time).toBe("P2D");
  });

  it("gives a null lead time when one of the two stops has no time, or when the times go backwards", () => {
    expect(leadTimeOnRoute([{ actor: "A" }, { actor: "B" }], "A", "B", false)).toMatchObject({ lead_time: null });
    expect(leadTimeOnRoute([{ actor: "A" }, { actor: "B" }, { actor: "C", time: "PT1H" }], "B", "C", false)?.lead_time).toBeNull();
    expect(leadTimeOnRoute([{ actor: "A", time: "PT2H" }, { actor: "B", time: "PT1H" }], "A", "B", false)?.lead_time).toBeNull();
  });
});
