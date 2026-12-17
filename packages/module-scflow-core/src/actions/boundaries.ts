import { type Instance } from "./refs.js";
import {
  type ActionAccess,
  type ScflowActionDefinition,
  cascadeParam,
  localizedTextParam,
  refParam,
  tagsParam,
  unique,
} from "./params.js";
import { deleteById } from "./delete-impact.js";
import { holdItem } from "./items.js";
import { localizedText } from "./text.js";

/** A text parameter: a string, or a map of language to string. */
type Text = string | Record<string, string>;

/** Parameters of `scflow/add_source` and `scflow/add_demand`. */
export interface AddBoundaryParams {
  actor: string;
  item: string;
  name?: string;
  description?: Text;
  tags?: string[];
}

/** Parameters of `scflow/add_source`. */
export type AddSourceParams = AddBoundaryParams;

/** Parameters of `scflow/add_demand`. */
export type AddDemandParams = AddBoundaryParams;

/** Parameters of `scflow/remove_source` and `scflow/remove_demand`. */
export interface RemoveBoundaryParams {
  id: string;
  cascade?: boolean;
}

/** Parameters of `scflow/remove_source`. */
export type RemoveSourceParams = RemoveBoundaryParams;

/** Parameters of `scflow/remove_demand`. */
export type RemoveDemandParams = RemoveBoundaryParams;

/** The result of `scflow/add_source` and `scflow/add_demand`. */
export interface BoundarySummary {
  id: string;
  /** The `item_at_actor` record that carries it. */
  held_item: string;
  actor: string;
  item: string;
}

/** Adds a source or a demand to the held item of an actor, which it holds first when needed. */
async function addBoundary(
  context: ActionAccess,
  schema: "scflow.source" | "scflow.demand",
  params: AddBoundaryParams,
): Promise<BoundarySummary> {
  const held = await holdItem(context, params.actor, params.item, { name: params.name });
  const input: Record<string, unknown> = { held_item: held.id };
  if (params.description !== undefined) {
    input.description = await localizedText(context, params.description);
  }
  const tags = unique(params.tags);
  if (tags !== undefined) {
    input.tags = tags;
  }
  const { after } = await context.runCommand(context.locator, { kind: "create", schema, input });
  const created = after[0] as unknown as Instance;
  return { id: created.id, held_item: held.id, actor: held.actor as string, item: held.item as string };
}

/** Declares that an item enters the network; see `scflow/add_source` in the topic `scflow/actions`. */
export const addSourceAction: ScflowActionDefinition<AddSourceParams, BoundarySummary> = {
  id: "scflow/add_source",
  writes: ["item_at_actor", "source"],
  title: "Add a source to a held item",
  description:
    "Declares that an item enters the network at an actor from outside it, with no flow, transformation or conversion behind it, " +
    "such as what a supplier delivers or the empty packaging a customer ends up with. It returns the source. " +
    "The actor holds the item afterwards: the action holds it first when it does not, and the domain of the item must be among " +
    "the domains of the actor. A held item may carry several sources, each added by its own call.",
  parameters: {
    type: "object",
    properties: {
      actor: refParam("actor", "Id or name of the actor where the item enters the network."),
      item: refParam("item", "Id or name of the item that enters."),
      name: { type: "string", description: "Name of the held item among those of the same item at the actor; empty when omitted." },
      description: localizedTextParam("Markdown description of the source."),
      tags: tagsParam("Tags of the source."),
    },
    required: ["actor", "item"],
    additionalProperties: false,
  },
  async run(params, context) {
    return addBoundary(context, "scflow.source", params);
  },
};

/** Removes a source; see `scflow/remove_source` in the topic `scflow/actions`. */
export const removeSourceAction: ScflowActionDefinition<RemoveSourceParams, { id: string }> = {
  id: "scflow/remove_source",
  writes: ["source"],
  destructive: true,
  title: "Remove a source",
  description:
    "Removes a source with its notes, and returns its id. The held item is kept. " +
    "The cascade parameter is accepted for consistency with the other delete actions and changes nothing.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("source", "Id of the source to remove."),
      cascade: cascadeParam("Has no effect: the notes of a source are always deleted with it."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.source", params.id, params.cascade);
    return { id: params.id };
  },
};

/** Declares that an item leaves the network; see `scflow/add_demand` in the topic `scflow/actions`. */
export const addDemandAction: ScflowActionDefinition<AddDemandParams, BoundarySummary> = {
  id: "scflow/add_demand",
  writes: ["item_at_actor", "demand"],
  title: "Add a demand to a held item",
  description:
    "Declares that an item leaves the network at an actor, to outside it, with no flow, transformation or conversion after it, " +
    "such as what a customer consumes. It returns the demand. " +
    "The actor holds the item afterwards: the action holds it first when it does not, and the domain of the item must be among " +
    "the domains of the actor. A held item may carry several demands, each added by its own call.",
  parameters: {
    type: "object",
    properties: {
      actor: refParam("actor", "Id or name of the actor where the item leaves the network."),
      item: refParam("item", "Id or name of the item that leaves."),
      name: { type: "string", description: "Name of the held item among those of the same item at the actor; empty when omitted." },
      description: localizedTextParam("Markdown description of the demand."),
      tags: tagsParam("Tags of the demand."),
    },
    required: ["actor", "item"],
    additionalProperties: false,
  },
  async run(params, context) {
    return addBoundary(context, "scflow.demand", params);
  },
};

/** Removes a demand; see `scflow/remove_demand` in the topic `scflow/actions`. */
export const removeDemandAction: ScflowActionDefinition<RemoveDemandParams, { id: string }> = {
  id: "scflow/remove_demand",
  writes: ["demand"],
  destructive: true,
  title: "Remove a demand",
  description:
    "Removes a demand with its notes, and returns its id. The held item is kept. " +
    "The cascade parameter is accepted for consistency with the other delete actions and changes nothing.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("demand", "Id of the demand to remove."),
      cascade: cascadeParam("Has no effect: the notes of a demand are always deleted with it."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.demand", params.id, params.cascade);
    return { id: params.id };
  },
};

/** The actions of the lot boundaries, in catalog order. */
export const BOUNDARY_ACTIONS = [addSourceAction, removeSourceAction, addDemandAction, removeDemandAction] as const;
