import { type Instance, withReferences } from "./refs.js";
import { type ActionAccess } from "./params.js";

/**
 * Every instance that a deletion can reach, read once so that the dependency
 * closure is computed in memory.
 */
export interface Snapshot {
  actors: Instance[];
  routes: Instance[];
  scopes: Instance[];
  flows: Instance[];
  items: Instance[];
  /** The `held_item` records. */
  held: Instance[];
  transformations: Instance[];
  /** The `transformation_line` instances. */
  lines: Instance[];
  conversions: Instance[];
  /** The `source` instances. */
  sources: Instance[];
  /** The `demand` instances. */
  demands: Instance[];
  /** The `route_stop` instances. */
  stops: Instance[];
  notes: Instance[];
}

/** The ids of the instances that a deletion removes, by kind. */
export interface DeletionSet {
  actors: Set<string>;
  routes: Set<string>;
  /** The scopes of a deleted scope type. */
  scopes: Set<string>;
  flows: Set<string>;
  items: Set<string>;
  held: Set<string>;
  transformations: Set<string>;
  lines: Set<string>;
  conversions: Set<string>;
  /** The sources of a deleted held item. */
  sources: Set<string>;
  /** The demands of a deleted held item. */
  demands: Set<string>;
  /** The stops at a deleted actor and those of a deleted route. */
  stops: Set<string>;
}

/** Reads the instances that a deletion can reach. */
export async function loadSnapshot(context: ActionAccess): Promise<Snapshot> {
  const all = async (schema: string): Promise<Instance[]> => {
    const { after } = await context.runCommand(context.locator, { kind: "query", schema });
    return after as unknown as Instance[];
  };
  return {
    actors: await withReferences(context, "scflow.actor", await all("scflow.actor")),
    routes: await withReferences(context, "scflow.route", await all("scflow.route")),
    scopes: await withReferences(context, "scflow.scope", await all("scflow.scope")),
    flows: await all("scflow.flow"),
    items: await withReferences(context, "scflow.item", await all("scflow.item")),
    held: await all("scflow.held_item"),
    transformations: await withReferences(context, "scflow.transformation", await all("scflow.transformation")),
    lines: await all("scflow.transformation_line"),
    conversions: await all("scflow.conversion"),
    sources: await all("scflow.source"),
    demands: await all("scflow.demand"),
    stops: await all("scflow.route_stop"),
    notes: await all("scflow.note"),
  };
}

/** An empty deletion set. */
export function newDeletionSet(): DeletionSet {
  return {
    actors: new Set(),
    routes: new Set(),
    scopes: new Set(),
    flows: new Set(),
    items: new Set(),
    held: new Set(),
    transformations: new Set(),
    lines: new Set(),
    conversions: new Set(),
    sources: new Set(),
    demands: new Set(),
    stops: new Set(),
  };
}

/**
 * Adds to the set everything that depends on what it already holds: what its actors, routes and items are held as, the flows that leave or reach those held items,
 * the transformations of its actors and routes, the lines of its transformations and held items, the conversions between those held items,
 * the sources and demands of its held items, and the stops at its actors and of its routes.
 *
 * One pass is enough: each kind depends only on the kinds computed before it.
 */
export function closeDeletionSet(snapshot: Snapshot, set: DeletionSet): void {
  for (const record of snapshot.held) {
    if (set.actors.has(record.holder as string) || set.routes.has(record.holder as string) || set.items.has(record.item as string)) {
      set.held.add(record.id);
    }
  }
  for (const flow of snapshot.flows) {
    if (set.held.has(flow.from_held_item as string) || set.held.has(flow.to_held_item as string)) {
      set.flows.add(flow.id);
    }
  }
  for (const transformation of snapshot.transformations) {
    if (set.actors.has(transformation.holder as string) || set.routes.has(transformation.holder as string)) {
      set.transformations.add(transformation.id);
    }
  }
  for (const line of snapshot.lines) {
    if (set.transformations.has(line.transformation as string) || set.held.has(line.held_item as string)) {
      set.lines.add(line.id);
    }
  }
  for (const conversion of snapshot.conversions) {
    if (set.held.has(conversion.from_held_item as string) || set.held.has(conversion.to_held_item as string)) {
      set.conversions.add(conversion.id);
    }
  }
  for (const source of snapshot.sources) {
    if (set.held.has(source.held_item as string)) {
      set.sources.add(source.id);
    }
  }
  for (const demand of snapshot.demands) {
    if (set.held.has(demand.held_item as string)) {
      set.demands.add(demand.id);
    }
  }
  for (const stop of snapshot.stops) {
    if (set.actors.has(stop.actor as string) || set.routes.has(stop.route as string)) {
      set.stops.add(stop.id);
    }
  }
}

/** The ids of every instance of the set, whatever its kind. */
export function allIds(set: DeletionSet): Set<string> {
  return new Set([
    ...set.actors,
    ...set.routes,
    ...set.scopes,
    ...set.flows,
    ...set.items,
    ...set.held,
    ...set.transformations,
    ...set.lines,
    ...set.conversions,
    ...set.sources,
    ...set.demands,
    ...set.stops,
  ]);
}

/** The notes that annotate one of the given entities. */
export function notesOn(snapshot: Snapshot, ids: ReadonlySet<string>): Instance[] {
  return snapshot.notes.filter((note) => ids.has(note.annotated as string));
}

/**
 * Deletes one instance. The relations of the schemas say what happens to what
 * references it: with `on_delete: confirm`, a plain delete is refused and
 * `cascade` removes the referencing instances too.
 */
export async function deleteById(context: ActionAccess, schema: string, id: string, cascade?: boolean): Promise<void> {
  await context.runCommand(context.locator, { kind: "delete", schema, filters: { id }, cascade: cascade === true });
}
