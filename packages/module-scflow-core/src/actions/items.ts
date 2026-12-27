import { type Instance, loadInstance } from "./refs.js";
import { type ActionAccess, type DatasetAccess, type ScflowActionDefinition, localizedTextParam, textParam, cascadeParam, refParam, tagsParam, unique } from "./params.js";
import { deleteById } from "./delete-impact.js";
import { localizedText } from "./text.js";

/** A text parameter: a string, or a map of language to string. */
type Text = string | Record<string, string>;

/** Parameters of `scflow/create_item_type`. */
export interface CreateItemTypeParams {
  name: Text;
  domain: string;
  description?: Text;
  tags?: string[];
}

/** Parameters of `scflow/create_item`. */
export interface CreateItemParams {
  name: string;
  type: string;
  description?: Text;
  tags?: string[];
}

/** Parameters of `scflow/update_item`. */
export interface UpdateItemParams {
  id: string;
  name?: string;
  description?: Text;
  type?: string;
  tags?: string[];
}

/** Parameters of `scflow/hold_item`. */
export interface HoldItemParams {
  holder: string;
  item: string;
  name?: string;
  tags?: string[];
}

/** Parameters of `scflow/release_held_item`. */
export interface ReleaseHeldItemParams {
  id: string;
  cascade?: boolean;
}

/** Parameters of `scflow/delete_item`. */
export interface DeleteItemParams {
  id: string;
  cascade?: boolean;
}

/** Parameters of `scflow/delete_item_type`. */
export interface DeleteItemTypeParams {
  id: string;
  cascade?: boolean;
}

/** The result of `scflow/create_item_type`. */
export interface ItemTypeSummary {
  id: string;
  name: Record<string, string>;
  domain: string;
}

/** The result of `scflow/create_item`. */
export interface ItemSummary {
  id: string;
  name: string;
  type: string;
}

/** The result of `scflow/hold_item`: an item held by an actor or a route. */
export interface HeldItemSummary {
  id: string;
  holder: string;
  item: string;
  /** The name that tells the held item apart from the others of the same item at the holder; empty when it has none. */
  name: string;
}

/** Creates an item type; see `scflow/create_item_type` in the topic `scflow/actions`. */
export const createItemTypeAction: ScflowActionDefinition<CreateItemTypeParams, ItemTypeSummary> = {
  id: "scflow/create_item_type",
  writes: ["item_type"],
  title: "Create an item type",
  description:
    "Creates an item type, a category of items bound to one flow domain (physical, information, financial or service), and returns it.",
  parameters: {
    type: "object",
    properties: {
      name: localizedTextParam("Name of the item type, a string or a map of language to string."),
      domain: {
        type: "string",
        enum: ["physical", "information", "financial", "service"],
        description: "The flow domain of the items of this type.",
      },
      description: localizedTextParam("Markdown description of the item type."),
      tags: tagsParam("Tags of the item type."),
    },
    required: ["name", "domain"],
    additionalProperties: false,
  },
  async run(params, context) {
    const name = await localizedText(context, params.name);
    const domain = params.domain;
    const input: Record<string, unknown> = { name, domain };
    if (params.description !== undefined) {
      input.description = await localizedText(context, params.description);
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      input.tags = tags;
    }
    const { after } = await context.runCommand(context.locator, { kind: "create", schema: "scflow.item_type", input });
    const type = after[0] as unknown as Instance;
    return { id: type.id, name: type.name as Record<string, string>, domain: type.domain as string };
  },
};

/** Creates an item; see `scflow/create_item` in the topic `scflow/actions`. */
export const createItemAction: ScflowActionDefinition<CreateItemParams, ItemSummary> = {
  id: "scflow/create_item",
  writes: ["item"],
  title: "Create an item",
  description: "Creates an item, a family of things the network moves and holds, of a given item type, and returns it.",
  parameters: {
    type: "object",
    properties: {
      name: textParam("Name of the item, unique among the items; a code such as a SKU is a name, other details go in the description."),
      type: refParam("item_type", "Id or name of the item type."),
      description: localizedTextParam("Markdown description of the item."),
      tags: tagsParam("Tags of the item."),
    },
    required: ["name", "type"],
    additionalProperties: false,
  },
  async run(params, context) {
    const name = params.name;
    const input: Record<string, unknown> = { name, type: params.type };
    if (params.description !== undefined) {
      input.description = await localizedText(context, params.description);
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      input.tags = tags;
    }
    const { after } = await context.runCommand(context.locator, { kind: "create", schema: "scflow.item", input });
    const item = after[0] as unknown as Instance;
    return { id: item.id, name: item.name as string, type: item.type as string };
  },
};

/** Updates an item; see `scflow/update_item` in the topic `scflow/actions`. */
export const updateItemAction: ScflowActionDefinition<UpdateItemParams, ItemSummary> = {
  id: "scflow/update_item",
  writes: ["item"],
  title: "Update an item",
  description:
    "Changes the name, description or type of an item and returns it. Only the given properties change. " +
    "The new type must have the domain of the current one: the domain of an item never changes.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("item", "Id or name of the item to update."),
      name: textParam("New name of the item."),
      description: localizedTextParam("New Markdown description; each given language replaces the same language, the others are kept."),
      type: refParam("item_type", "Id or name of the new item type."),
      tags: tagsParam("New tags; they replace the current ones."),
    },
    required: ["id"],
    minProperties: 2,
    additionalProperties: false,
  },
  async run(params, context) {
    const patch: Record<string, unknown> = {};

    if (params.name !== undefined) {
      patch.name = params.name;
    }
    if (params.description !== undefined) {
      patch.description = { set: await localizedText(context, params.description) };
    }
    if (params.type !== undefined) {
      const item = await loadInstance(context, "scflow.item", params.id);
      const from = await loadInstance(context, "scflow.item_type", item.type);
      const to = await loadInstance(context, "scflow.item_type", params.type);
      if (from.domain !== to.domain) {
        throw new Error(`scflow/update_item: the domain of an item never changes; give an item type of the domain "${String(from.domain)}"`);
      }
      patch.type = params.type;
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      patch.tags = tags;
    }

    const { after } = await context.runCommand(context.locator, {
      kind: "update",
      schema: "scflow.item",
      filters: { id: params.id },
      input: patch,
    });
    const updated = after[0] as unknown as Instance;
    return {
      id: updated.id,
      name: updated.name as string,
      type: updated.type as string,
    };
  },
};

/** Makes an actor or a route hold an item; see `scflow/hold_item` in the topic `scflow/actions`. */
export const holdItemAction: ScflowActionDefinition<HoldItemParams, HeldItemSummary> = {
  id: "scflow/hold_item",
  writes: ["held_item"],
  title: "Hold an item",
  description:
    "Makes an actor or a route hold an item (inventory, queue, cash or backlog) and returns the record. The domain of the item must be " +
    "among the domains of the holder. A route holds an item only when something happens to it in transit. A holder holds a given item once under a given name: the name tells apart two stocks of one item, " +
    "such as available stock and quarantine, and is empty by default. " +
    "When the holder already holds the item under that name, the existing record is returned.",
  parameters: {
    type: "object",
    properties: {
      holder: refParam("holder", "Id or name of the actor or route."),
      item: refParam("item", "Id or name of the item."),
      name: { type: "string", description: "Name of the held item among those of the same item at the holder, such as `quarantine`; empty when omitted." },
      tags: tagsParam("Tags of the record, when the action creates it."),
    },
    required: ["holder", "item"],
    additionalProperties: false,
  },
  async run(params, context) {
    return summarizeHeld(await holdItem(context, params.holder, params.item, { name: params.name, tags: unique(params.tags) }));
  },
};

/** Removes an item from an actor; see `scflow/release_held_item` in the topic `scflow/actions`. */
export const releaseHeldItemAction: ScflowActionDefinition<ReleaseHeldItemParams, { id: string }> = {
  id: "scflow/release_held_item",
  writes: ["held_item", "source", "demand", "transformation_line"],
  destructive: true,
  title: "Release a held item",
  description:
    "Removes an item from the actor or route that holds it, and returns the id of the removed record. It is refused while a " +
    "transformation line, a source or a demand uses the record, unless cascade is true, which deletes those lines, sources and demands first. " +
    "Give the id of the record returned by hold_item.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("held_item", "Id of the held-item record to remove."),
      cascade: cascadeParam("When true, also deletes the transformation lines, the sources and the demands of the record."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.held_item", params.id, params.cascade);
    return { id: params.id };
  },
};

/** Deletes an item; see `scflow/delete_item` in the topic `scflow/actions`. */
export const deleteItemAction: ScflowActionDefinition<DeleteItemParams, { id: string }> = {
  id: "scflow/delete_item",
  writes: ["item", "flow", "held_item", "source", "demand", "transformation_line", "conversion"],
  destructive: true,
  title: "Delete an item",
  description:
    "Deletes an item. It is refused while actors or routes hold it, flows carry it or conversions link them, unless cascade is true, which " +
    "deletes the held records, the flows that carry it and the conversions first, with the transformation lines that use the held " +
    "records and the notes of every deleted entity.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("item", "Id or name of the item to delete."),
      cascade: cascadeParam("When true, also deletes the held records, the flows that carry the item, the conversions, the transformation lines and the notes."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.item", params.id, params.cascade);
    return { id: params.id };
  },
};

/** Deletes an item type; see `scflow/delete_item_type` in the topic `scflow/actions`. */
export const deleteItemTypeAction: ScflowActionDefinition<DeleteItemTypeParams, { id: string }> = {
  id: "scflow/delete_item_type",
  writes: ["item", "item_type", "flow", "held_item", "source", "demand", "transformation_line", "conversion"],
  destructive: true,
  title: "Delete an item type",
  description:
    "Deletes an item type. It is refused while items have this type, unless cascade is true, which deletes those items first, " +
    "each with the cascade of scflow/delete_item.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("item_type", "Id or name of the item type to delete."),
      cascade: cascadeParam("When true, also deletes the items of this type with their held records, flows, lines and notes."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.item_type", params.id, params.cascade);
    return { id: params.id };
  },
};

/** The actions of the lot items and inventory, in catalog order. */
export const ITEM_ACTIONS = [
  createItemTypeAction,
  createItemAction,
  updateItemAction,
  holdItemAction,
  releaseHeldItemAction,
  deleteItemAction,
  deleteItemTypeAction,
] as const;

/**
 * Returns the `held_item` record of a holder, an item and a name (empty when absent), and
 * creates it when the holder does not hold the item under that name yet. The engine refuses a
 * breach of the rules of the record.
 */
export async function holdItem(
  context: DatasetAccess,
  holder: string,
  item: string,
  options: { name?: string; tags?: string[] } = {},
): Promise<Instance> {
  const name = options.name ?? "";
  const tags = options.tags;
  const existing = await context.runCommand(context.locator, {
    kind: "query",
    schema: "scflow.held_item",
    filters: { holder, item, name },
  });
  if (existing.after.length > 0) {
    return existing.after[0] as unknown as Instance;
  }
  const { after } = await context.runCommand(context.locator, {
    kind: "create",
    schema: "scflow.held_item",
    input: { holder, item, name, ...(tags === undefined ? {} : { tags }) },
  });
  return after[0] as unknown as Instance;
}

function summarizeHeld(record: Instance): HeldItemSummary {
  return { id: record.id, holder: record.holder as string, item: record.item as string, name: (record.name as string | undefined) ?? "" };
}
