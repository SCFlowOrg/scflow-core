/** One stop of a route, as {@link leadTimeOnRoute} reads it. */
export interface StopInput {
  /** Id of the actor of the stop. */
  actor: string;
  /** ISO 8601 duration from the departure of the route to the arrival at the stop; zero on the first stop when absent. */
  time?: string | null;
  /** The same on the return trip, from the departure at the last stop; zero on the last stop when absent. */
  reverse_time?: string | null;
}

/** The stops, by index, where a path of {@link leadTimeOnRoute} must start or end. */
export interface NamedStops {
  from_index?: number;
  to_index?: number;
}

/** A path between two stops of a route, found by {@link leadTimeOnRoute}. */
export interface RoutePath {
  /** `forward` follows the order of the stops, `reverse` goes against it. */
  direction: "forward" | "reverse";
  /** Index of the stop the path starts from, in the list of stops. */
  from_index: number;
  /** Index of the stop the path ends at. */
  to_index: number;
  /** Difference of the times of the two stops; `null` when one has none. */
  lead_time: string | null;
}

/**
 * Finds the path of a route from a stop of the actor `from` to a stop of the actor `to`, and
 * subtracts their times.
 *
 * The forward path starts at the first stop of `from` that a later stop of `to` follows, and ends
 * at the first such stop of `to`. When there is none and `bidirectional` is true, the reverse path
 * is the forward path of the stops taken in reverse order. It uses the reverse times when a stop has
 * one, and mirrors the outbound times otherwise.
 *
 * @param stops The stops of one route, in the order of their `sequence`.
 * @param from Id of the actor the path starts from.
 * @param to Id of the actor the path ends at.
 * @param bidirectional Whether the route serves its stops in both orders.
 * @param named The stops the path must start from or end at.
 * @returns The path, or `undefined` when the route has none from `from` to `to`.
 */
export function leadTimeOnRoute(
  stops: readonly StopInput[],
  from: string,
  to: string,
  bidirectional: boolean,
  named: NamedStops = {},
): RoutePath | undefined {
  const starts = (i: number) => stops[i].actor === from && (named.from_index ?? i) === i;
  const ends = (j: number) => stops[j].actor === to && (named.to_index ?? j) === j;
  const last = stops.length - 1;
  const time = (i: number) => stops[i].time ?? (i === 0 ? "PT0S" : null);
  const reverseTime = (i: number) => stops[i].reverse_time ?? (i === last ? "PT0S" : null);

  for (let i = 0; i <= last; i += 1) {
    if (!starts(i)) continue;
    for (let j = i + 1; j <= last; j += 1) {
      if (ends(j)) return { direction: "forward", from_index: i, to_index: j, lead_time: difference(time(i), time(j)) };
    }
  }
  if (!bidirectional) return undefined;
  const mirrored = stops.every((stop) => !stop.reverse_time);
  for (let i = last; i >= 0; i -= 1) {
    if (!starts(i)) continue;
    for (let j = i - 1; j >= 0; j -= 1) {
      if (ends(j)) {
        const lead_time = mirrored ? difference(time(j), time(i)) : difference(reverseTime(i), reverseTime(j));
        return { direction: "reverse", from_index: i, to_index: j, lead_time };
      }
    }
  }
  return undefined;
}

/** The pattern of the time of a stop: an ISO 8601 duration without years nor months, whose length is fixed. */
export const STOP_TIME_PATTERN = String.raw`^P(?=.)((\d+W)|(\d+D))*(T(?=.)((\d+H)|(\d+M)|(\d+(\.\d+)?S))*)?$`;

/** The length of a time of a stop in seconds, a day counting 24 hours. */
export function durationSeconds(duration: string): number {
  const units: Record<string, number> = { W: 604800, D: 86400, H: 3600, M: 60, S: 1 };
  let seconds = 0;
  for (const [, value, unit] of duration.matchAll(/(\d+(?:\.\d+)?)([WDHMS])/g)) seconds += Number(value) * units[unit];
  return seconds;
}

/** The duration from the time `start` to the time `end`, in days, hours, minutes and seconds. */
function difference(start: string | null, end: string | null): string | null {
  if (start === null || end === null) return null;
  let rest = round(durationSeconds(end) - durationSeconds(start));
  if (rest < 0) return null;
  const take = (size: number) => {
    const count = Math.floor(rest / size);
    rest = round(rest - count * size);
    return count;
  };
  const days = take(86400);
  const hours = take(3600);
  const minutes = take(60);
  const date = days ? `${days}D` : "";
  const clock = `${hours ? `${hours}H` : ""}${minutes ? `${minutes}M` : ""}${rest ? `${rest}S` : ""}`;
  if (!date && !clock) return "PT0S";
  return `P${date}${clock ? `T${clock}` : ""}`;
}

/**
 * The pattern of an ISO 8601 duration, `PnYnMnWnDTnHnMnS`, as the `duration` scalar type of
 * `mcl:core` declares it.
 */
export const DURATION_PATTERN = String.raw`^P(?=.)((\d+Y)|(\d+M)|(\d+W)|(\d+D))*(T(?=.)((\d+H)|(\d+M)|(\d+(\.\d+)?S))*)?$`;

/** The designators of a duration, date ones then time ones, in the order they are written. */
const DATE_DESIGNATORS = ["Y", "M", "W", "D"];
const TIME_DESIGNATORS = ["H", "M", "S"];

/**
 * Sums ISO 8601 durations component by component: years with years, hours with hours. The sum
 * needs no calendar, so `P1D` plus `PT12H` is `P1DT12H` and two `PT45M` make `PT90M`.
 *
 * @returns The sum, `PT0S` for no duration.
 * @throws When a value is not an ISO 8601 duration.
 */
export function addDurations(durations: readonly string[]): string {
  const date = [0, 0, 0, 0];
  const time = [0, 0, 0];
  const pattern = new RegExp(DURATION_PATTERN);
  for (const duration of durations) {
    if (!pattern.test(duration)) {
      throw new Error(`"${duration}" is not an ISO 8601 duration`);
    }
    const [datePart, timePart = ""] = duration.slice(1).split("T");
    for (const [, value, unit] of datePart.matchAll(/(\d+)([YMWD])/g)) date[DATE_DESIGNATORS.indexOf(unit)] += Number(value);
    for (const [, value, unit] of timePart.matchAll(/(\d+(?:\.\d+)?)([HMS])/g)) time[TIME_DESIGNATORS.indexOf(unit)] += Number(value);
  }
  const write = (values: number[], units: string[]) =>
    values.map((value, k) => (value === 0 ? "" : `${round(value)}${units[k]}`)).join("");
  const datePart = write(date, DATE_DESIGNATORS);
  const timePart = write(time, TIME_DESIGNATORS);
  if (datePart === "" && timePart === "") return "PT0S";
  return `P${datePart}${timePart === "" ? "" : `T${timePart}`}`;
}

/** A sum of decimal seconds without the noise of floating point. */
function round(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}
