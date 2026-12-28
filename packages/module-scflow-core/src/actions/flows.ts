import { loadInstance, type Instance } from "./refs.js";
import {
  type ActionAccess,
  cascadeParam,
  FLOW_DOMAINS,
  localizedTextParam,
  nullableRefParam,
  refParam,
  type ScflowActionDefinition,
  tagsParam,
  unique,
} from "./params.js";
import { deleteById } from "./delete-impact.js";
import { createFlow, createFlowBetween } from "../flows.js";
import { holdItem } from "./items.js";
import { localizedText } from "./text.js";
import { checkRouteServesFlows, stopsOf, stopsServeFlow } from "./routes.js";

/** The directions of a flow type, in the declaration order of the `flow_direction` scalar type. */
const FLOW_DIRECTIONS = ["forward", "same-level", "reverse"] as const;

/** Parameters of `scflow/create_flow_type`. */
export interface CreateFlowTypeParams {
  name: string | Record<string, string>;
  domain: string;
  direction?: string;
  description?: string | Record<string, string>;
  tags?: string[];
}

/** Parameters of `scflow/delete_flow_type`. */
export interface DeleteFlowTypeParams {
  id: string;
  cascade?: boolean;
}

/** A flow type as `scflow/create_flow_type` returns it. */
export interface FlowTypeSummary {
  id: string;
  name: Record<string, string>;
  domain: string;
  direction: string;
}

/** Parameters of `scflow/create_flow`. */
export interface CreateFlowParams {
  source?: string;
  destination?: string;
  item?: string;
  from_held_item?: string;
  to_held_item?: string;
  source_name?: string;
  destination_name?: string;
  type?: string;
  bidirectional?: boolean;
  route?: string;
  loading_stop?: string;
  unloading_stop?: string;
  description?: string | Record<string, string>;
  tags?: string[];
}

/** Parameters of `scflow/update_flow`. */
export interface UpdateFlowParams {
  id: string;
  from_held_item?: string;
  to_held_item?: string;
  source?: string;
  destination?: string;
  source_name?: string;
  destination_name?: string;
  type?: string | null;
  bidirectional?: boolean;
  description?: string | Record<string, string>;
  tags?: string[];
}

/** Parameters of `scflow/delete_flow`. */
export interface DeleteFlowParams {
  id: string;
  cascade?: boolean;
}

/**
 * A flow as `scflow/create_flow` returns it; `type` is absent when it has none and `route` when it travels on none.
 * A flow has no name: its two held items and its route identify it. Its `source`, `destination` and `item` are
 * derived, never stored: the holders of its held items and the item they carry.
 */
export interface FlowSummary {
  id: string;
  /** The held item the flow leaves. */
  from_held_item: string;
  /** The held item the flow reaches. */
  to_held_item: string;
  /** The holder of `from_held_item`. */
  source: string;
  /** The holder of `to_held_item`. */
  destination: string;
  /** The item of the two held items. */
  item: string;
  type?: string;
  bidirectional: boolean;
  route?: string;
  loading_stop?: string;
  unloading_stop?: string;
}

/** A flow as `scflow/update_flow` returns it; `left_route` is the route that a redirected flow no longer travels on. */
export interface UpdatedFlowSummary extends FlowSummary {
  left_route?: string;
}

/** Creates a flow type; see `scflow/create_flow_type` in the topic `scflow/actions`. */
export const createFlowTypeAction: ScflowActionDefinition<CreateFlowTypeParams, FlowTypeSummary> = {
  id: "scflow/create_flow_type",
  writes: ["flow_type"],
  title: "Create a flow type",
  description:
    "Creates a flow type, what a flow means such as a delivery, a return or a disposal, bound to one flow domain " +
    "(physical, information, financial or service), with the direction of its flows, and returns it.",
  parameters: {
    type: "object",
    properties: {
      name: localizedTextParam("Name of the flow type, a string or a map of language to string."),
      domain: { type: "string", enum: [...FLOW_DOMAINS], description: "The flow domain of the flows of this type." },
      direction: {
        type: "string",
        enum: [...FLOW_DIRECTIONS],
        default: "forward",
        description:
          "Direction of the flows of this type: forward (default), along the main stream from suppliers to customers; " +
          "same-level, between peers such as an overflow warehouse or a subcontractor; reverse, against the main stream, as " +
          "reverse logistics (returns, recalls, disposal, empty packaging) and as a request, an order or a forecast going " +
          "upstream to ask for a delivery, while the delivery itself stays forward. Independent of the bidirectional flag of a flow.",
      },
      description: localizedTextParam("Markdown description of the flow type."),
      tags: tagsParam("Tags of the flow type."),
    },
    required: ["name", "domain"],
    additionalProperties: false,
  },
  async run(params, context) {
    const input: Record<string, unknown> = { name: await localizedText(context, params.name), domain: params.domain };
    if (params.direction !== undefined) input.direction = params.direction;
    if (params.description !== undefined) input.description = await localizedText(context, params.description);
    const tags = unique(params.tags);
    if (tags !== undefined) input.tags = tags;
    const { after } = await context.runCommand(context.locator, { kind: "create", schema: "scflow.flow_type", input });
    const flowType = after[0] as unknown as Instance;
    return {
      id: flowType.id,
      name: flowType.name as Record<string, string>,
      domain: flowType.domain as string,
      direction: flowType.direction as string,
    };
  },
};

/** Deletes a flow type; see `scflow/delete_flow_type` in the topic `scflow/actions`. */
export const deleteFlowTypeAction: ScflowActionDefinition<DeleteFlowTypeParams, { id: string }> = {
  id: "scflow/delete_flow_type",
  writes: ["flow_type", "flow"],
  destructive: true,
  title: "Delete a flow type",
  description:
    "Deletes a flow type and returns its id. The flows that have this type are kept and have no type afterwards. " +
    "The cascade parameter is accepted for consistency with the other delete actions and changes nothing.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("flow_type", "Id or name of the flow type to delete."),
      cascade: cascadeParam("Has no effect: deleting a flow type never deletes a flow."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    // The relation `type` of a flow has no `on_delete`, so the engine clears it on the flows of the type.
    await deleteById(context, "scflow.flow_type", params.id);
    return { id: params.id };
  },
};

/** Creates a flow between two holders; see `scflow/create_flow` in the topic `scflow/actions`. */
export const createFlowAction: ScflowActionDefinition<CreateFlowParams, FlowSummary> = {
  id: "scflow/create_flow",
  writes: ["flow", "held_item"],
  title: "Create a flow",
  description:
    "Creates a flow that carries an item from a source to a destination, each an actor or a route, and returns it. Give source, destination and item, " +
    "or from_held_item and to_held_item, the held items that exist, as a sheet does; the two forms are not mixed. A flow links two held items: " +
    "the held item of the item at the source, found by source_name (empty by default), and the one at the destination, found by destination_name; " +
    "the holder that does not hold the item under that name yet holds it afterwards, and the domain of the item must be among the domains of both. " +
    "The same held item twice is refused: to transfer an item between two stocks of one holder, such as available stock and quarantine, give a source_name or a destination_name that differs. " +
    "Set bidirectional to true so that the flow carries items in both directions; it is one-way otherwise. " +
    "A flow has no name: its two held items and its route identify it, and the description holds what else there is to say. " +
    "Give type to say what the flow means: its domain must be the domain of the item. " +
    "Give route to make the flow travel on an existing route, as scflow/set_flow_route does; creating a flow never creates a route. " +
    "A flow from or to a route, which loads or unloads the item, travels on that route without giving it, and its other end is an actor of one of its stops. " +
    "loading_stop and unloading_stop name the stops of the route where the flow is loaded and unloaded, when its actors alone do not say which. " +
    "A flow between two actors needs a route: without one it is accepted and reported by scflow/inspect_missing_routes.",
  parameters: {
    type: "object",
    properties: {
      source: refParam("holder", "Id or name of the actor or route the flow starts from; required with destination and item, unless the held items are given."),
      destination: refParam("holder", "Id or name of the actor or route the flow arrives at; required with source and item, unless the held items are given."),
      item: refParam("item", "Id or name of the item the flow carries; required with source and destination, unless the held items are given."),
      from_held_item: refParam("held_item", "Id of the held item the flow leaves, in place of source, item and source_name."),
      to_held_item: refParam("held_item", "Id of the held item the flow reaches, in place of destination, item and destination_name."),
      source_name: { type: "string", description: "Name of the held item the flow leaves at the source, such as `quarantine`; empty when omitted." },
      destination_name: { type: "string", description: "Name of the held item the flow reaches at the destination, such as `quarantine`; empty when omitted." },
      type: refParam("flow_type", "Id or name of the flow type; none when omitted."),
      bidirectional: {
        type: "boolean",
        description: "Whether the flow carries items in both directions; false when omitted.",
      },
      route: refParam("route", "Id or name of the route the flow travels on; none when omitted."),
      loading_stop: refParam("route_stop", "Id of the stop of the route where the flow is loaded, a stop at its source; optional."),
      unloading_stop: refParam("route_stop", "Id of the stop of the route where the flow is unloaded, a stop at its destination; optional."),
      description: localizedTextParam("Markdown description of the flow."),
      tags: tagsParam("Tags of the flow."),
    },
    additionalProperties: false,
  },
  async run(params, context) {
    const bidirectional = params.bidirectional;
    const description = params.description === undefined ? undefined : await localizedText(context, params.description);
    const tags = unique(params.tags);
    const rest = {
      ...(params.type === undefined ? {} : { type: params.type }),
      ...(bidirectional === undefined ? {} : { bidirectional }),
      ...(params.route === undefined ? {} : { route: params.route }),
      ...(params.loading_stop === undefined ? {} : { loading_stop: params.loading_stop }),
      ...(params.unloading_stop === undefined ? {} : { unloading_stop: params.unloading_stop }),
      ...(description === undefined ? {} : { description }),
      ...(tags === undefined ? {} : { tags }),
    };

    const heldGiven = params.from_held_item !== undefined || params.to_held_item !== undefined;
    const actorsGiven = [params.source, params.destination, params.item, params.source_name, params.destination_name].some((value) => value !== undefined);
    let flow: Record<string, unknown>;
    if (heldGiven) {
      if (params.from_held_item === undefined || params.to_held_item === undefined || actorsGiven) {
        throw new Error("scflow/create_flow: give from_held_item and to_held_item, and none of source, destination, item, source_name and destination_name");
      }
      flow = await createFlowBetween(context, context.locator, { from_held_item: params.from_held_item, to_held_item: params.to_held_item, ...rest });
    } else {
      for (const required of ["source", "destination", "item"] as const) {
        if (params[required] === undefined) {
          throw new Error(`scflow/create_flow: ${required} is required, with source, destination and item, or from_held_item and to_held_item instead`);
        }
      }
      flow = await createFlow(context, context.locator, {
        source: params.source as string,
        destination: params.destination as string,
        item: params.item as string,
        ...(params.source_name === undefined ? {} : { source_name: params.source_name }),
        ...(params.destination_name === undefined ? {} : { destination_name: params.destination_name }),
        ...rest,
      });
    }
    if (flow.route) await checkRouteServesFlows(context, flow.route as string, [flow.id as string]);
    return summarizeFlow(context, flow as unknown as Instance);
  },
};

/** Updates a flow; see `scflow/update_flow` in the topic `scflow/actions`. */
export const updateFlowAction: ScflowActionDefinition<UpdateFlowParams, UpdatedFlowSummary> = {
  id: "scflow/update_flow",
  writes: ["flow", "held_item"],
  title: "Update a flow",
  description:
    "Changes the ends, type, bidirectional flag, description or tags of a flow and returns it. Only the given properties change; " +
    "type accepts null to remove it. A type whose domain differs from the item or the route of the flow is refused. " +
    "To redirect a flow, keeping its id and its notes, change its ends: give from_held_item or to_held_item, held items that exist, " +
    "or source, source_name, destination or destination_name; the two forms are not mixed. An end is then held by the given holder, " +
    "or its current one, under the given name, empty by default, so destination_name alone changes the stock at the same holder; " +
    "a holder that does not hold the item under that name yet holds it afterwards, and the old held item stays. " +
    "The item of a flow never changes: a held item of another item, a holder outside its domain and the same held item twice are refused. " +
    "A redirected flow keeps its route when the route still serves it and otherwise leaves it, given in left_route; no route is created, " +
    "an end on a route puts the flow on that route, and the loading and unloading stops that no longer fit are cleared. " +
    "Making a flow bidirectional is refused when its route does not serve the other direction. Its route changes with scflow/set_flow_route.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("flow", "Id of the flow to update."),
      from_held_item: refParam("held_item", "Id of the held item the flow leaves from now on, in place of source and source_name."),
      to_held_item: refParam("held_item", "Id of the held item the flow reaches from now on, in place of destination and destination_name."),
      source: refParam("holder", "Id or name of the actor or route the flow starts from now on."),
      destination: refParam("holder", "Id or name of the actor or route the flow arrives at from now on."),
      source_name: { type: "string", description: "Name of the held item the flow leaves at the source, such as `quarantine`; empty when omitted with source." },
      destination_name: { type: "string", description: "Name of the held item the flow reaches at the destination, such as `quarantine`; empty when omitted with destination." },
      type: nullableRefParam("flow_type", "Id or name of the new flow type, or null to remove the type of the flow."),
      bidirectional: {
        type: "boolean",
        description: "Whether the flow carries items in both directions.",
      },
      description: localizedTextParam("New Markdown description; each given language replaces the same language, the others are kept."),
      tags: tagsParam("New tags; they replace the current ones."),
    },
    required: ["id"],
    minProperties: 2,
    additionalProperties: false,
  },
  async run(params, context) {
    const patch: Record<string, unknown> = {};

    if (params.type !== undefined) {
      patch.type = params.type;
    }
    const bidirectional = params.bidirectional;
    if (bidirectional !== undefined) {
      patch.bidirectional = bidirectional;
    }
    if (params.description !== undefined) {
      patch.description = { set: await localizedText(context, params.description) };
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      patch.tags = tags;
    }
    const redirection = await redirect(context, params);
    Object.assign(patch, redirection?.patch);

    const { after } = await context.runCommand(context.locator, {
      kind: "update",
      schema: "scflow.flow",
      filters: { id: params.id },
      input: patch,
    });
    const flow = after[0] as unknown as Instance;
    if ((redirection || bidirectional === true) && flow.route) await checkRouteServesFlows(context, flow.route as string, [flow.id]);
    const summary = await summarizeFlow(context, flow);
    return redirection?.leftRoute === undefined ? summary : { ...summary, left_route: redirection.leftRoute };
  },
};

/**
 * The new ends of a flow that `scflow/update_flow` redirects, with the route and the stops that follow them, holding the
 * item where an end lacks it; `undefined` when the call leaves both ends as they are.
 */
async function redirect(
  context: ActionAccess,
  params: UpdateFlowParams,
): Promise<{ patch: Record<string, unknown>; leftRoute?: string } | undefined> {
  const heldGiven = params.from_held_item !== undefined || params.to_held_item !== undefined;
  const holdersGiven = [params.source, params.destination, params.source_name, params.destination_name].some((value) => value !== undefined);
  if (!heldGiven && !holdersGiven) return undefined;
  if (heldGiven && holdersGiven) {
    throw new Error("scflow/update_flow: give from_held_item or to_held_item, or source, source_name, destination or destination_name, not both forms");
  }

  const flow = await loadInstance(context, "scflow.flow", params.id);
  const current = await flowEnds(context, flow);
  const newEnd = async (held: Instance, heldId?: string, holder?: string, name?: string): Promise<Instance> => {
    if (heldId !== undefined) return loadInstance(context, "scflow.held_item", heldId);
    if (holder === undefined && name === undefined) return held;
    return holdItem(context, holder ?? (held.holder as string), current.item, { name });
  };
  const from = await newEnd(current.from, params.from_held_item, params.source, params.source_name);
  const to = await newEnd(current.to, params.to_held_item, params.destination, params.destination_name);
  if (from.id === current.from.id && to.id === current.to.id) return undefined;
  if (from.item !== current.item || to.item !== current.item) {
    throw new Error("scflow/update_flow: the item of a flow never changes: give held items of the item it carries");
  }
  if (from.id === to.id) {
    throw new Error("a flow links two different held items: give a source_name or a destination_name that tells them apart");
  }

  const route = await routeAfter(context, flow, from.holder as string, to.holder as string);
  const leftRoute = flow.route && route.route !== flow.route ? (flow.route as string) : undefined;
  return { patch: { from_held_item: from.id, to_held_item: to.id, ...route }, leftRoute };
}

/**
 * The route and the named stops of a flow redirected to the holders `source` and `destination`: the route that holds one
 * of them, else its current route when it still serves the flow, else none. No route is created.
 */
async function routeAfter(
  context: ActionAccess,
  flow: Instance,
  source: string,
  destination: string,
): Promise<{ route: string | null; loading_stop: string | null; unloading_stop: string | null }> {
  const { after: holding } = await context.runCommand(context.locator, {
    kind: "query",
    schema: "scflow.route",
    filters: { id: { in: [source, destination] } },
  });
  const held = holding[0] as unknown as Instance | undefined;
  const id = held?.id ?? (flow.route as string | undefined);
  const none = { route: null, loading_stop: null, unloading_stop: null };
  if (!id) return none;

  const route = held ?? (await loadInstance(context, "scflow.route", id));
  const stops = await stopsOf(context, id);
  const fitting = (stop: unknown, actor: string) => (stops.some((s) => s.id === stop && s.actor === actor) ? (stop as string) : null);
  const load = fitting(flow.loading_stop, source);
  const unload = fitting(flow.unloading_stop, destination);
  // The route loads or unloads the item of an end it holds: there is nothing to serve.
  if (held) return { route: id, loading_stop: load, unloading_stop: unload };

  // A named stop that keeps the route from serving the flow is cleared too.
  for (const [loading_stop, unloading_stop] of [[load, unload], [load, null], [null, unload], [null, null]]) {
    const candidate = { ...flow, loading_stop, unloading_stop };
    if (stopsServeFlow(stops, candidate, source, destination, route.bidirectional === true)) return { route: id, loading_stop, unloading_stop };
  }
  return none;
}

/** Deletes a flow; see `scflow/delete_flow` in the topic `scflow/actions`. */
export const deleteFlowAction: ScflowActionDefinition<DeleteFlowParams, { id: string }> = {
  id: "scflow/delete_flow",
  writes: ["flow"],
  destructive: true,
  title: "Delete a flow",
  description: "Deletes a flow and returns its id. The items held by its ends are kept. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("flow", "Id of the flow to delete."),
      cascade: cascadeParam("Has no effect: nothing depends on a flow but its notes, which are always deleted with it."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await context.runCommand(context.locator, { kind: "delete", schema: "scflow.flow", filters: { id: params.id } });
    return { id: params.id };
  },
};

/** The actions of the lot flows and connectivity, in catalog order. */
export const FLOW_ACTIONS = [createFlowTypeAction, deleteFlowTypeAction, createFlowAction, updateFlowAction, deleteFlowAction] as const;

/** The two held items of a flow, with their holders and the item they carry: what its source, destination and item are. */
export async function flowEnds(
  context: ActionAccess,
  flow: Instance,
): Promise<{ from: Instance; to: Instance; source: string; destination: string; item: string }> {
  const from = await loadInstance(context, "scflow.held_item", flow.from_held_item);
  const to = await loadInstance(context, "scflow.held_item", flow.to_held_item);
  return { from, to, source: from.holder as string, destination: to.holder as string, item: from.item as string };
}

/** The summary of a flow that the flow actions return. */
export async function summarizeFlow(context: ActionAccess, flow: Instance): Promise<FlowSummary> {
  const ends = await flowEnds(context, flow);
  const summary: FlowSummary = {
    id: flow.id,
    from_held_item: flow.from_held_item as string,
    to_held_item: flow.to_held_item as string,
    source: ends.source,
    destination: ends.destination,
    item: ends.item,
    bidirectional: flow.bidirectional as boolean,
  };
  if (flow.type) {
    summary.type = flow.type as string;
  }
  if (flow.route) {
    summary.route = flow.route as string;
  }
  if (flow.loading_stop) {
    summary.loading_stop = flow.loading_stop as string;
  }
  if (flow.unloading_stop) {
    summary.unloading_stop = flow.unloading_stop as string;
  }
  return summary;
}
