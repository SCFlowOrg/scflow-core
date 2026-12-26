import { loadInstance, type Instance } from "./refs.js";
import { type ActionAccess, type ScflowActionDefinition, localizedTextParam, nullableLocalizedTextParam, cascadeParam, refParam, tagsParam, unique } from "./params.js";
import { deleteById } from "./delete-impact.js";
import { createConversion, createConversionBetween } from "../conversions.js";
import { localizedText } from "./text.js";

/** A text parameter: a string, or a map of language to string. */
type Text = string | Record<string, string>;

/** Parameters of `scflow/create_conversion`. */
export interface CreateConversionParams {
  holder?: string;
  from_item?: string;
  to_item?: string;
  from_name?: string;
  to_name?: string;
  from_held_item?: string;
  to_held_item?: string;
  description?: Text;
  tags?: string[];
}

/** Parameters of `scflow/update_conversion`. */
export interface UpdateConversionParams {
  id: string;
  description?: Text | null;
  tags?: string[];
}

/** Parameters of `scflow/delete_conversion`. */
export interface DeleteConversionParams {
  id: string;
  cascade?: boolean;
}

/** The result of `scflow/create_conversion` and `scflow/update_conversion`. */
export interface ConversionSummary {
  id: string;
  /** The holder of the held items. */
  holder: string;
  /** The item that is consumed, the item of the first held item. */
  from_item: string;
  /** The item that results, the item of the second held item. */
  to_item: string;
  from_held_item: string;
  to_held_item: string;
}

/** Creates a conversion; see `scflow/create_conversion` in the topic `scflow/actions`. */
export const createConversionAction: ScflowActionDefinition<CreateConversionParams, ConversionSummary> = {
  id: "scflow/create_conversion",
  writes: ["conversion", "held_item"],
  title: "Create a conversion",
  description:
    "Creates a conversion, a shortcut for a transformation of one line consumed and one produced, which turns one held item of an actor or a route into another held item of the same one, and returns it. " +
    "Give holder, from_item and to_item, or from_held_item and to_held_item, the held items that exist, as a sheet does; the two forms are not mixed. " +
    "A conversion links two held items: the one of from_item at the holder, found by from_name (empty by default), and the one of to_item, found by to_name; " +
    "the holder holds afterwards what it did not hold under that name, and the domain of each item must be among the domains of the holder. " +
    "The two items must be in the same flow domain, and the two held items cannot change afterwards. " +
    "The same held item twice is refused: to turn an item into itself, such as available stock into quarantine, give a from_name or a to_name that differs. " +
    "A conversion has no name: its two held items identify it, and the description holds what else there is to say. The description and the tags are optional.",
  parameters: {
    type: "object",
    properties: {
      holder: refParam("holder", "Id or name of the actor or route where the conversion takes place; required with from_item and to_item, unless the held items are given."),
      from_item: refParam("item", "Id or name of the item that is converted; required with holder and to_item, unless the held items are given."),
      to_item: refParam("item", "Id or name of the item that results; it has the domain of from_item; required with holder and from_item, unless the held items are given."),
      from_name: { type: "string", description: "Name of the held item that is consumed, such as `available`; empty when omitted." },
      to_name: { type: "string", description: "Name of the held item that is produced, such as `quarantine`; empty when omitted." },
      from_held_item: refParam("held_item", "Id of the held item that is consumed, in place of holder, from_item and from_name."),
      to_held_item: refParam("held_item", "Id of the held item that is produced, in place of holder, to_item and to_name."),
      description: localizedTextParam("Markdown description of the conversion."),
      tags: tagsParam("Tags of the conversion."),
    },
    additionalProperties: false,
  },
  async run(params, context) {
    const description = params.description === undefined ? undefined : await localizedText(context, params.description);
    const tags = unique(params.tags);
    const rest = { ...(description === undefined ? {} : { description }), ...(tags === undefined ? {} : { tags }) };

    const heldGiven = params.from_held_item !== undefined || params.to_held_item !== undefined;
    const itemsGiven = [params.holder, params.from_item, params.to_item, params.from_name, params.to_name].some((value) => value !== undefined);
    let conversion: Record<string, unknown>;
    if (heldGiven) {
      if (params.from_held_item === undefined || params.to_held_item === undefined || itemsGiven) {
        throw new Error("scflow/create_conversion: give from_held_item and to_held_item, and none of holder, from_item, to_item, from_name and to_name");
      }
      conversion = await createConversionBetween(context, context.locator, {
        from_held_item: params.from_held_item,
        to_held_item: params.to_held_item,
        ...rest,
      });
    } else {
      for (const required of ["holder", "from_item", "to_item"] as const) {
        if (params[required] === undefined) {
          throw new Error(`scflow/create_conversion: ${required} is required, with holder, from_item and to_item, or from_held_item and to_held_item instead`);
        }
      }
      conversion = await createConversion(context, context.locator, {
        holder: params.holder as string,
        from_item: params.from_item as string,
        to_item: params.to_item as string,
        ...(params.from_name === undefined ? {} : { from_name: params.from_name }),
        ...(params.to_name === undefined ? {} : { to_name: params.to_name }),
        ...rest,
      });
    }
    return summarizeConversion(context, conversion as unknown as Instance);
  },
};

/** Updates the description and the tags of a conversion; see `scflow/update_conversion` in the topic `scflow/actions`. */
export const updateConversionAction: ScflowActionDefinition<UpdateConversionParams, ConversionSummary> = {
  id: "scflow/update_conversion",
  writes: ["conversion"],
  title: "Update a conversion",
  description:
    "Changes the description or the tags of a conversion and returns it. Only the given properties change; null clears " +
    "the description, and tags replaces the whole list. " +
    "The two held items of a conversion, so its holder and its two items, never change: to change them, delete the conversion and create another.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("conversion", "Id of the conversion to update."),
      description: nullableLocalizedTextParam(
        "New Markdown description; each given language replaces the same language, the others are kept. null removes the description.",
      ),
      tags: tagsParam("New tags; they replace the current ones."),
    },
    required: ["id"],
    minProperties: 2,
    additionalProperties: false,
  },
  async run(params, context) {
    const patch: Record<string, unknown> = {};

    if (params.description !== undefined) {
      patch.description = params.description === null ? null : { set: await localizedText(context, params.description) };
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      patch.tags = tags;
    }

    const { after } = await context.runCommand(context.locator, {
      kind: "update",
      schema: "scflow.conversion",
      filters: { id: params.id },
      input: patch,
    });
    return summarizeConversion(context, after[0] as unknown as Instance);
  },
};

/** Deletes a conversion; see `scflow/delete_conversion` in the topic `scflow/actions`. */
export const deleteConversionAction: ScflowActionDefinition<DeleteConversionParams, { id: string }> = {
  id: "scflow/delete_conversion",
  writes: ["conversion"],
  destructive: true,
  title: "Delete a conversion",
  description:
    "Deletes a conversion with its notes, and returns its id. The holder, the items and the held items are kept. " +
    "The cascade parameter is accepted for consistency with the other delete actions and changes nothing.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("conversion", "Id of the conversion to delete."),
      cascade: cascadeParam("Has no effect: the notes of a conversion are always deleted with it."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.conversion", params.id);
    return { id: params.id };
  },
};

/** The actions of the lot conversions, in catalog order. */
export const CONVERSION_ACTIONS = [createConversionAction, updateConversionAction, deleteConversionAction] as const;

/** The summary of a conversion: its two held items, and the holder and the items they give. */
export async function summarizeConversion(context: ActionAccess, conversion: Instance): Promise<ConversionSummary> {
  const from = await loadInstance(context, "scflow.held_item", conversion.from_held_item);
  const to = await loadInstance(context, "scflow.held_item", conversion.to_held_item);
  return {
    id: conversion.id,
    holder: from.holder as string,
    from_item: from.item as string,
    to_item: to.item as string,
    from_held_item: conversion.from_held_item as string,
    to_held_item: conversion.to_held_item as string,
  };
}
