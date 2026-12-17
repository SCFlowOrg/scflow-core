import { type Instance, withReferences } from "./refs.js";
import { type ActionAccess } from "./params.js";

/**
 * Every instance that a deletion can reach, read once so that the dependency
 * closure is computed in memory.
 */
export interface Snapshot {
  actors: Instance[];
  /** The scopes, the global scope included. */
  scopes: Instance[];
  flows: Instance[];
  items: Instance[];
  /** The `item_at_actor` records. */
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
  /** The lanes and interiors that a deleted actor or scope holds. */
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
  /** The stops of routes at a deleted actor. */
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
    scopes: await withReferences(context, "scflow.scope", await all("scflow.scope")),
    flows: await all("scflow.flow"),
    items: await withReferences(context, "scflow.item", await all("scflow.item")),
    held: await all("scflow.item_at_actor"),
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
 * Adds actors and scopes to the set, each with everything it holds: the interior of an actor, the
 * lanes of a scope, and the actors of a scope, transitively. The global scope is never added.
 */
export function addContainment(snapshot: Snapshot, set: DeletionSet, actorIds: Iterable<string> = [], scopeIds: Iterable<string> = []): void {
  for (const id of actorIds) {
    set.actors.add(id);
  }
  for (const id of scopeIds) {
    set.scopes.add(id);
  }
  for (let changed = true; changed; ) {
    changed = false;
    for (const scope of snapshot.scopes) {
      const container = scope.parent_scope as string | undefined | null;
      const owner = scope.owner_actor as string | undefined | null;
      if (!set.scopes.has(scope.id) && ((container && set.scopes.has(container)) || (owner && set.actors.has(owner)))) {
        set.scopes.add(scope.id);
        changed = true;
      }
    }
    for (const actor of snapshot.actors) {
      if (!set.actors.has(actor.id) && set.scopes.has(actor.scope as string)) {
        set.actors.add(actor.id);
        changed = true;
      }
    }
  }
}

/**
 * Adds to the set everything that depends on what it already holds: what its scopes and actors
 * contain, what its actors and items are held as, the flows that leave or reach those held items,
 * the transformations of its actors, the lines of its transformations and held items, the conversions of its actors and items,
 * the sources and demands of its held items, and the stops of routes at its actors.
 *
 * One pass is enough: each kind depends only on the kinds computed before it.
 */
export function closeDeletionSet(snapshot: Snapshot, set: DeletionSet): void {
  addContainment(snapshot, set);
  for (const record of snapshot.held) {
    if (set.actors.has(record.actor as string) || set.items.has(record.item as string)) {
      set.held.add(record.id);
    }
  }
  for (const flow of snapshot.flows) {
    if (set.held.has(flow.from_held_item as string) || set.held.has(flow.to_held_item as string)) {
      set.flows.add(flow.id);
    }
  }
  for (const transformation of snapshot.transformations) {
    if (set.actors.has(transformation.actor as string)) {
      set.transformations.add(transformation.id);
    }
  }
  for (const line of snapshot.lines) {
    if (set.transformations.has(line.transformation as string) || set.held.has(line.held_item as string)) {
      set.lines.add(line.id);
    }
  }
  for (const conversion of snapshot.conversions) {
    if (
      set.actors.has(conversion.actor as string) ||
      set.items.has(conversion.from_item as string) ||
      set.items.has(conversion.to_item as string)
    ) {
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
    if (set.actors.has(stop.actor as string)) {
      set.stops.add(stop.id);
    }
  }
}

/** The ids of every instance of the set, whatever its kind. */
export function allIds(set: DeletionSet): Set<string> {
  return new Set([
    ...set.actors,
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
