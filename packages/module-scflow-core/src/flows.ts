import type { MclAccess } from "@scfloworg/core";
import type { DatasetAccess } from "./actions/params.js";
import { holdItem } from "./actions/items.js";
import { type Instance } from "./actions/refs.js";

/** The two holders, actors or routes, a flow connects, by id. */
export interface FlowEndsInput {
  /** Id of the holder the flow starts from. */
  source: string;
  /** Id of the holder the flow arrives at. */
  destination: string;
}

/** The input of {@link createFlow}. */
export interface CreateFlowInput extends FlowEndsInput {
  /** Id of the item the flow carries. */
  item: string;
  /** Name of the held item the flow leaves at the source; empty when absent. */
  source_name?: string;
  /** Name of the held item the flow reaches at the destination; empty when absent. */
  destination_name?: string;
  /** Id of the flow type; none when absent. The item belongs to its domain. */
  type?: string;
  /**
   * Whether the flow is bidirectional, that is carries items in both
   * directions between the two held items. `false` when absent.
   */
  bidirectional?: boolean;
  /**
   * Id of the route the flow travels on; when absent, the route that holds one of its ends, else
   * none. The route is never created here: the engine refuses a route whose stops do not hold the
   * actors the flow leaves and reaches.
   */
  route?: string;
  /** Id of the stop of the route where the flow is loaded, at its source; none when absent. */
  loading_stop?: string;
  /** Id of the stop of the route where the flow is unloaded, at its destination; none when absent. */
  unloading_stop?: string;
  /** Markdown description of the flow, one entry per language. The flow has none when absent. */
  description?: Record<string, string>;
  /** Tags of the flow. */
  tags?: string[];
}

/**
 * Lists the flow domains common to two holders, without writing anything.
 *
 * The common domains are the intersection of the `domains` of the types of
 * `source` and `destination`, in the declaration order of `flow_domain`.
 * An interface uses it to accept or refuse a drag and drop between two actors:
 * an empty list refuses it.
 *
 * @returns The common flow domains; an empty list when the actors share none.
 * @throws When an actor does not exist.
 */
export async function getCommonFlowDomains(
  mcl: MclAccess,
  locator: string,
  input: FlowEndsInput,
): Promise<string[]> {
  const sourceDomains = await domainsOfHolder(mcl, locator, input.source);
  const destinationDomains = await domainsOfHolder(mcl, locator, input.destination);
  return sourceDomains.filter((domain) => destinationDomains.includes(domain));
}

/**
 * Creates one flow from the held item of `source` to the held item of `destination`.
 *
 * Each end is found by its actor, the item and its name (`source_name` or
 * `destination_name`, empty when absent), and created when the actor does not
 * hold the item under that name yet, as `scflow/add_source` does. The flow
 * takes `input.bidirectional` as its `bidirectional` flag, and
 * `input.description` and `input.tags` when they are given. The source and the
 * destination of the flow are not stored: they are the actors of its held items.
 * The engine refuses a breach of the rules of a flow, such as `flow_same_item`,
 * `flow_unique` and `flow_item_type_domain`.
 *
 * @returns The created flow.
 * @throws When an actor, the item or a route does not exist, when the two held
 *   items are the same one (a transfer of an item at one actor under one name),
 *   or when a rule is broken.
 */
export async function createFlow(
  mcl: MclAccess,
  locator: string,
  input: CreateFlowInput,
): Promise<Record<string, unknown>> {
  const { source, destination, item, type, bidirectional = false, route, loading_stop, unloading_stop, description, tags } = input;

  const from = await holdItem(onDataset(mcl, locator), source, item, { name: input.source_name });
  const to = await holdItem(onDataset(mcl, locator), destination, item, { name: input.destination_name });
  return createFlowBetween(mcl, locator, {
    from_held_item: from.id as string,
    to_held_item: to.id as string,
    type,
    bidirectional,
    route,
    loading_stop,
    unloading_stop,
    description,
    tags,
  });
}

/** What `createFlowBetween` takes: the two held items, then what `createFlow` takes of the flow itself. */
export interface CreateFlowBetweenInput
  extends Pick<CreateFlowInput, "type" | "bidirectional" | "route" | "loading_stop" | "unloading_stop" | "description" | "tags"> {
  from_held_item: string;
  to_held_item: string;
}

/**
 * Creates one flow between two held items that exist, given by id: the form of a sheet, which names the held items
 * and not the actors and the item. The engine refuses a breach of the rules of a flow, and the same held item twice.
 */
export async function createFlowBetween(
  mcl: MclAccess,
  locator: string,
  input: CreateFlowBetweenInput,
): Promise<Record<string, unknown>> {
  const { from_held_item, to_held_item, type, bidirectional = false, loading_stop, unloading_stop, description, tags } = input;
  if (from_held_item === to_held_item) {
    throw new Error("a flow links two different held items: give a source_name or a destination_name that tells them apart");
  }

  const route = input.route ?? (await routeHolding(mcl, locator, [from_held_item, to_held_item]));
  const { after } = await mcl.runCommand(locator, {
    kind: "create",
    schema: "scflow.flow",
    input: {
      from_held_item,
      to_held_item,
      bidirectional,
      ...(type === undefined ? {} : { type }),
      ...(route === undefined ? {} : { route }),
      ...(loading_stop === undefined ? {} : { loading_stop }),
      ...(unloading_stop === undefined ? {} : { unloading_stop }),
      ...(description === undefined ? {} : { description: { ...description } }),
      ...(tags === undefined ? {} : { tags: [...tags] }),
    },
  });
  return after[0] as unknown as Record<string, unknown>;
}

/** The access of the actions on the dataset `locator`. */
function onDataset(mcl: MclAccess, locator: string): DatasetAccess {
  return { locator, runCommand: (at, command) => mcl.runCommand(at, command), runScript: (at, script) => mcl.runScript(at, script) };
}

/** Reads one instance by id; the id of a missing instance is quoted in the error. */
async function loadInstance(mcl: MclAccess, locator: string, schema: string, id: string): Promise<Instance> {
  const { after } = await mcl.runCommand(locator, { kind: "query", schema, filters: { id } });
  if (after.length === 0) {
    throw new Error(`${schema} "${id}" does not exist`);
  }
  return after[0] as unknown as Instance;
}

/** The route that holds one of the held items, which a flow from or to it travels on; `undefined` when actors hold both. */
async function routeHolding(mcl: MclAccess, locator: string, heldItems: readonly string[]): Promise<string | undefined> {
  for (const id of heldItems) {
    const held = await loadInstance(mcl, locator, "scflow.held_item", id);
    const { after } = await mcl.runCommand(locator, { kind: "query", schema: "scflow.route", filters: { id: held.holder as string } });
    if (after.length > 0) return held.holder as string;
  }
  return undefined;
}

async function domainsOfHolder(mcl: MclAccess, locator: string, holderId: string): Promise<string[]> {
  const route = await mcl.runCommand(locator, { kind: "query", schema: "scflow.route", filters: { id: holderId } });
  const [schema, typeSchema, property] =
    route.after.length > 0 ? ["scflow.route", "scflow.route_type", "route_type"] : ["scflow.actor", "scflow.actor_type", "type"];
  const holder = await loadInstance(mcl, locator, schema, holderId);
  const type = await loadInstance(mcl, locator, typeSchema, holder[property] as string);
  return type.domains as string[];
}
