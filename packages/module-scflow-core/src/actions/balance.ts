import { balanceOf, hintFor, type Lack } from "../balance.js";
import { labelOf, withReferences, type Instance } from "./refs.js";
import { type ScflowActionDefinition, refParam } from "./params.js";

/** Parameters of `scflow/inspect_balance`. */
export interface InspectBalanceParams {
  scope?: string;
  actor?: string;
}

/** A held item without an entry or without an exit, as `scflow/inspect_balance` reports it. */
export interface OpenHeldItemSummary {
  /** The id of the `item_at_actor` record. */
  id: string;
  /** The reference of the actor: its name as short as it stays unambiguous. */
  actor: string;
  /** The reference of the item. */
  item: string;
  /** The name of the held item, such as the name of a held item of the owner of an interior; absent when it has none. */
  name?: string;
  /** What it lacks, `entry` before `exit`. */
  missing: Lack[];
  /** What would close it, in words, naming the actions to call. */
  hint: string;
}

/** The result of `scflow/inspect_balance`. */
export interface InspectBalanceResult {
  /** True when no held item is open. */
  balanced: boolean;
  counts: {
    /** The held items judged: those of the scope or the actor asked for, else all. */
    heldItems: number;
    open: number;
    missingEntry: number;
    missingExit: number;
  };
  open: OpenHeldItemSummary[];
}

/** Lists the held items without an entry or an exit; see `scflow/inspect_balance` in the topic `scflow/actions`. */
export const inspectBalanceAction: ScflowActionDefinition<InspectBalanceParams, InspectBalanceResult> = {
  id: "scflow/inspect_balance",
  writes: [],
  kind: "read",
  title: "Inspect the balance of the held items",
  description:
    "Lists the held items that have no entry, no exit, or neither, each with what it lacks and a hint that names how to close it. " +
    "Each held item is judged on its own, so the held item of the owner of an interior is judged like any other. " +
    "A held item has an entry when a flow reaches it (a bidirectional flow counts both ways), a transformation line produces it, " +
    "a conversion at the actor results in its item, or a source is declared on it; it has an exit in the mirror cases, with a demand in place of a source. " +
    "It is a diagnostic: a network that is not balanced is valid, and nothing is refused or written. " +
    "Call it after a batch of changes, fix what it reports and quote it in the summary. " +
    "Give a scope or an actor to judge only its held items; the flows of the whole network are still read.",
  parameters: {
    type: "object",
    properties: {
      scope: refParam("scope", "Id or name of a scope: only the held items of its actors are judged."),
      actor: refParam("actor", "Id or name of an actor: only its held items are judged. Not with scope."),
    },
    additionalProperties: false,
  },
  async run(params, context) {
    if (params.scope !== undefined && params.actor !== undefined) {
      throw new Error('give either "scope" or "actor", not both');
    }
    const all = async (schema: string): Promise<Instance[]> => {
      const { after } = await context.runCommand(context.locator, { kind: "query", schema });
      return after as unknown as Instance[];
    };
    const actors = await withReferences(context, "scflow.actor", await all("scflow.actor"));
    const items = await withReferences(context, "scflow.item", await all("scflow.item"));
    const heldItems = await all("scflow.item_at_actor");

    const only = restriction(actors, params);
    const open = balanceOf(
      {
        heldItems: heldItems.map((held) => ({ id: held.id, actor: held.actor as string, item: held.item as string })),
        flows: (await all("scflow.flow")).map((flow) => ({
          from_held_item: flow.from_held_item as string,
          to_held_item: flow.to_held_item as string,
          bidirectional: flow.bidirectional === true,
        })),
        lines: (await all("scflow.transformation_line")).map((line) => ({ held_item: line.held_item as string, role: line.role as string })),
        conversions: (await all("scflow.conversion")).map((conversion) => ({
          actor: conversion.actor as string,
          from_item: conversion.from_item as string,
          to_item: conversion.to_item as string,
        })),
        sources: (await all("scflow.source")).map((source) => ({ held_item: source.held_item as string })),
        demands: (await all("scflow.demand")).map((demand) => ({ held_item: demand.held_item as string })),
      },
      only ? { actors: only } : {},
    );

    const reference = (instances: Instance[], id: string) => labelOf(instances.find((instance) => instance.id === id) ?? { id });
    const summaries = open.map(
      (entry): OpenHeldItemSummary => ({
        id: entry.id,
        actor: reference(actors, entry.actor),
        item: reference(items, entry.item),
        ...(nameOf(heldItems, entry.id) ? { name: nameOf(heldItems, entry.id) } : {}),
        missing: entry.missing,
        hint: hintFor(entry.missing),
      }),
    );
    return {
      balanced: summaries.length === 0,
      counts: {
        heldItems: only ? heldItems.filter((held) => only.has(held.actor as string)).length : heldItems.length,
        open: summaries.length,
        missingEntry: summaries.filter((entry) => entry.missing.includes("entry")).length,
        missingExit: summaries.filter((entry) => entry.missing.includes("exit")).length,
      },
      open: summaries,
    };
  },
};

function nameOf(heldItems: Instance[], id: string): string {
  return ((heldItems.find((held) => held.id === id)?.name as string | undefined) ?? "");
}

/** The actors whose held items are judged, or `undefined` for every actor. */
function restriction(actors: Instance[], params: InspectBalanceParams): ReadonlySet<string> | undefined {
  if (params.actor !== undefined) {
    return new Set([params.actor]);
  }
  if (params.scope !== undefined) {
    return new Set(actors.filter((actor) => actor.scope === params.scope).map((actor) => actor.id));
  }
  return undefined;
}

/** The actions of the lot balance, in catalog order. */
export const BALANCE_ACTIONS = [inspectBalanceAction] as const;
