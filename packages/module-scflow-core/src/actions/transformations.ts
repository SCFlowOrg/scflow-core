import { loadInstance, type Instance } from "./refs.js";
import { cascadeParam, unique, tagsParam, type ActionAccess, type ScflowActionDefinition, localizedTextParam, nullableLocalizedTextParam, refParam, referenceHint, textParam } from "./params.js";
import { deleteById } from "./delete-impact.js";
import { holdItem } from "./items.js";
import { localizedText } from "./text.js";

/** A text parameter: a string, or a map of language to string. */
type Text = string | Record<string, string>;

/** Parameters of `scflow/create_transformation_type`. */
export interface CreateTransformationTypeParams {
  name: Text;
  description?: Text;
  tags?: string[];
}

/** Parameters of `scflow/create_transformation`. */
export interface CreateTransformationParams {
  holder: string;
  type: string;
  name: string;
  description?: Text;
  tags?: string[];
}

/** Parameters of `scflow/connect_transformation_line`. */
export interface ConnectTransformationLineParams {
  transformation: string;
  held_item: string;
  role: "consumed" | "produced";
  tags?: string[];
}

/** Parameters of `scflow/define_process`. */
export interface DefineProcessParams {
  holder: string;
  transformation_type: string;
  name: string;
  consumed_items?: string[];
  produced_items?: string[];
  /** Names of the held items of the consumed items, in the order of `consumed_items`. */
  consumed_names?: string[];
  /** Names of the held items of the produced items, in the order of `produced_items`. */
  produced_names?: string[];
}

/** Parameters of `scflow/delete_transformation`. */
export interface DeleteTransformationParams {
  id: string;
  cascade?: boolean;
}

/** Parameters of `scflow/update_transformation`. */
export interface UpdateTransformationParams {
  id: string;
  name?: string;
  description?: Text | null;
  tags?: string[];
}

/** Parameters of `scflow/move_transformation_line`. */
export interface MoveTransformationLineParams {
  id: string;
  transformation: string;
}

/** Parameters of `scflow/disconnect_transformation_line`. */
export interface DisconnectTransformationLineParams {
  id: string;
  cascade?: boolean;
}

/** The result of `scflow/move_transformation_line`. */
export interface MovedTransformationLine extends TransformationLineSummary {
  /** The transformation the line left, when the move deleted it. */
  deleted_transformation?: string;
}

/** The result of `scflow/disconnect_transformation_line`. */
export interface DisconnectedTransformationLine {
  id: string;
  /** The transformation of the line, when the removal deleted it. */
  deleted_transformation?: string;
}

/** Parameters of `scflow/delete_transformation_type`. */
export interface DeleteTransformationTypeParams {
  id: string;
  cascade?: boolean;
}

/** The result of `scflow/create_transformation_type`. */
export interface TransformationTypeSummary {
  id: string;
  name: Record<string, string>;
}

/** A transformation as the actions return it. */
export interface TransformationSummary {
  id: string;
  name: string;
  /** The name as short as it stays unambiguous, with its holder when another holder has a transformation of that name. */
  reference: string;
  type: string;
  holder: string;
}

/** A transformation line as the actions return it. */
export interface TransformationLineSummary {
  id: string;
  transformation: string;
  held_item: string;
  role: string;
}

/** The result of `scflow/define_process`. */
export interface DefinedProcess {
  transformation: TransformationSummary;
  lines: TransformationLineSummary[];
  /** The transformation type the action created, when the name given designated none. */
  created_type?: TransformationTypeSummary;
}

/** The description of a transformation type given by name, which the action creates when it does not exist. */
const TYPE_PARAMETER =
  "Id or name of the transformation type. Give its name; never give an id you were not given. " +
  "A name no type has creates that type, so write the name of an existing type exactly as it is.";

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function insertTransformationType(context: ActionAccess, input: Record<string, unknown>): Promise<TransformationTypeSummary> {
  const { after } = await context.runCommand(context.locator, { kind: "create", schema: "scflow.transformation_type", input });
  const type = after[0] as unknown as Instance;
  return { id: type.id, name: type.name as Record<string, string> };
}

/** The type a reference designates, created from the reference when it is a name that designates none. */
async function transformationTypeOf(context: ActionAccess, reference: string): Promise<{ id: string; created?: TransformationTypeSummary }> {
  try {
    return { id: await context.resolveReference("scflow.transformation_type", reference) };
  } catch (error) {
    if ((error as { code?: string }).code !== "unresolved_reference" || ID.test(reference)) throw error;
  }
  const created = await insertTransformationType(context, { name: await localizedText(context, reference) });
  return { id: created.id, created };
}

/** Creates a transformation type; see `scflow/create_transformation_type` in the topic `scflow/actions`. */
export const createTransformationTypeAction: ScflowActionDefinition<
  CreateTransformationTypeParams,
  TransformationTypeSummary
> = {
  id: "scflow/create_transformation_type",
  writes: ["transformation_type"],
  title: "Create a transformation type",
  description:
    "Creates a transformation type, a kind of operation such as assembly, machining, packaging or inspection, and returns it.",
  parameters: {
    type: "object",
    properties: {
      name: localizedTextParam("Name of the transformation type, a string or a map of language to string."),
      description: localizedTextParam("Markdown description of the transformation type."),
      tags: tagsParam("Tags of the transformation type."),
    },
    required: ["name"],
    additionalProperties: false,
  },
  async run(params, context) {
    const input: Record<string, unknown> = { name: await localizedText(context, params.name) };
    if (params.description !== undefined) {
      input.description = await localizedText(context, params.description);
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      input.tags = tags;
    }
    return insertTransformationType(context, input);
  },
};

/** Creates a transformation; see `scflow/create_transformation` in the topic `scflow/actions`. */
export const createTransformationAction: ScflowActionDefinition<CreateTransformationParams, TransformationSummary> = {
  id: "scflow/create_transformation",
  writes: ["transformation"],
  title: "Create a transformation",
  description:
    "Creates a transformation of a given type inside an actor or a route, with no line yet, and returns it. " +
    "Its name is required and has no default; it is unique among the transformations of the actor or route.",
  parameters: {
    type: "object",
    properties: {
      holder: refParam("holder", "Id or name of the actor or route that executes the transformation."),
      type: refParam("transformation_type", "Id or name of the transformation type."),
      name: textParam("Name of the transformation, unique among the transformations of the actor or route, such as Assembly."),
      description: localizedTextParam("Markdown description of the transformation."),
      tags: tagsParam("Tags of the transformation."),
    },
    required: ["holder", "type", "name"],
    additionalProperties: false,
  },
  async run(params, context) {
    return insertTransformation(context, params.holder, params.type, {
      name: params.name,
      ...(params.description === undefined ? {} : { description: await localizedText(context, params.description) }),
      ...(params.tags === undefined ? {} : { tags: unique(params.tags) }),
    });
  },
};

/** Connects a held item to a transformation; see `scflow/connect_transformation_line` in the topic `scflow/actions`. */
export const connectTransformationLineAction: ScflowActionDefinition<
  ConnectTransformationLineParams,
  TransformationLineSummary
> = {
  id: "scflow/connect_transformation_line",
  writes: ["transformation_line"],
  title: "Connect a transformation line",
  description:
    "Connects a held item to a transformation, as an input (consumed) or an output (produced), and returns the line. " +
    "The held item is held by the actor or route of the transformation; a transformation of a route may also reference an item held by an actor " +
    "of one of its stops, when the route loads or unloads what it transforms. When the same line exists, it is returned. Give the id of the held-item record.",
  parameters: {
    type: "object",
    properties: {
      transformation: refParam("transformation", "Id or name of the transformation."),
      held_item: refParam("held_item", "Id of the held-item record, held by the actor or route of the transformation, or by an actor of a stop of its route."),
      role: { type: "string", enum: ["consumed", "produced"], description: "Whether the transformation consumes or produces the item." },
      tags: tagsParam("Tags of the line, when the action creates it."),
    },
    required: ["transformation", "held_item", "role"],
    additionalProperties: false,
  },
  async run(params, context) {
    return summarizeLine(await insertLine(context, params.transformation, params.held_item, params.role, unique(params.tags)));
  },
};

/** Changes a transformation; see `scflow/update_transformation` in the topic `scflow/actions`. */
export const updateTransformationAction: ScflowActionDefinition<UpdateTransformationParams, TransformationSummary> = {
  id: "scflow/update_transformation",
  writes: ["transformation"],
  title: "Update a transformation",
  description:
    "Changes the name, the description or the tags of a transformation and returns it. Only the given properties change; " +
    "null clears the description, and tags replaces the whole list. The name stays unique among the transformations of the actor or route. " +
    "The type and the holder of a transformation never change.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("transformation", "Id or name of the transformation to update."),
      name: textParam("New name of the transformation."),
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
    if (params.name !== undefined) {
      patch.name = params.name;
    }
    if (params.description !== undefined) {
      patch.description = params.description === null ? null : { set: await localizedText(context, params.description) };
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      patch.tags = tags;
    }
    const { after } = await context.runCommand(context.locator, {
      kind: "update",
      schema: "scflow.transformation",
      filters: { id: params.id },
      input: patch,
    });
    return summarizeTransformation(context, after[0] as unknown as Instance);
  },
};

/** Moves a line to another transformation; see `scflow/move_transformation_line` in the topic `scflow/actions`. */
export const moveTransformationLineAction: ScflowActionDefinition<MoveTransformationLineParams, MovedTransformationLine> = {
  id: "scflow/move_transformation_line",
  writes: ["transformation", "transformation_line"],
  destructive: true,
  title: "Move a transformation line",
  description:
    "Moves an input or an output to another transformation, with its notes and tags, and returns the line. " +
    "The new transformation must be one that may reference the held item of the line. When it already has a line for that held item and role, " +
    "the moved line is deleted with its notes and the existing one is returned. The transformation the line leaves is deleted, with its other lines, " +
    "when no line of the same role remains in it, so it has no input or no output left; its id is then returned as deleted_transformation.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("transformation_line", "Id of the line to move."),
      transformation: refParam("transformation", "Id or name of the transformation that takes the line."),
    },
    required: ["id", "transformation"],
    additionalProperties: false,
  },
  async run(params, context) {
    const line = await loadInstance(context, "scflow.transformation_line", params.id);
    const source = line.transformation as string;
    if (source === params.transformation) {
      return summarizeLine(line);
    }
    const { after: same } = await context.runCommand(context.locator, {
      kind: "query",
      schema: "scflow.transformation_line",
      filters: { transformation: params.transformation, held_item: line.held_item, role: line.role },
    });
    let moved: Instance;
    if (same.length > 0) {
      moved = same[0] as unknown as Instance;
      await deleteById(context, "scflow.transformation_line", line.id);
    } else {
      const { after } = await context.runCommand(context.locator, {
        kind: "update",
        schema: "scflow.transformation_line",
        filters: { id: line.id },
        input: { transformation: params.transformation },
      });
      moved = after[0] as unknown as Instance;
    }
    return { ...summarizeLine(moved), ...(await deleteIfEmptied(context, source, line.role as string)) };
  },
};

/** Deletes a line; see `scflow/disconnect_transformation_line` in the topic `scflow/actions`. */
export const disconnectTransformationLineAction: ScflowActionDefinition<
  DisconnectTransformationLineParams,
  DisconnectedTransformationLine
> = {
  id: "scflow/disconnect_transformation_line",
  writes: ["transformation", "transformation_line"],
  destructive: true,
  title: "Disconnect a transformation line",
  description:
    "Deletes an input or an output of a transformation, with its notes, and returns its id. The held item is kept. " +
    "The transformation is deleted, with its other lines, when no line of the same role remains in it, so it has no input or no output left; " +
    "its id is then returned as deleted_transformation. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("transformation_line", "Id of the line to delete."),
      cascade: cascadeParam("Has no effect: the notes of a line are always deleted with it."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    const line = await loadInstance(context, "scflow.transformation_line", params.id);
    await deleteById(context, "scflow.transformation_line", line.id);
    return { id: line.id, ...(await deleteIfEmptied(context, line.transformation as string, line.role as string)) };
  },
};

/** Defines a whole process in one step; see `scflow/define_process` in the topic `scflow/actions`. */
export const defineProcessAction: ScflowActionDefinition<DefineProcessParams, DefinedProcess> = {
  id: "scflow/define_process",
  writes: ["transformation_type", "transformation", "held_item", "transformation_line"],
  title: "Define a process",
  description:
    "Creates a named transformation of a given type at an actor or a route, makes it hold the consumed and produced items that it does not " +
    "hold yet, and attaches a line for each of them, in one step. Every item must be in a domain of the holder. " +
    "For a route that transforms the item of a stop, connect that held item with scflow/connect_transformation_line. " +
    "It is also how one held item of an actor or a route becomes or is moved to another, such as available stock put in quarantine: " +
    "one consumed and one produced item, told apart by consumed_names and produced_names. " +
    "A transformation type that does not exist is created from its name and returned as created_type. " +
    "Returns the transformation and its lines.",
  parameters: {
    type: "object",
    properties: {
      holder: refParam("holder", "Id or name of the actor or route."),
      transformation_type: textParam(TYPE_PARAMETER),
      name: textParam("Name of the transformation, unique among the transformations of the actor or route, such as Assembly."),
      consumed_items: {
        type: "array",
        items: { type: "string", ref: "item" },
        description: "Items consumed, each an id or a name." + referenceHint("item"),
      },
      consumed_names: {
        type: "array",
        items: { type: "string" },
        description: "Names of the held items of the consumed items, in the order of consumed_items; an item with no entry, or an empty one, is held with no name.",
      },
      produced_items: {
        type: "array",
        items: { type: "string", ref: "item" },
        description: "Items produced, each an id or a name." + referenceHint("item"),
      },
      produced_names: {
        type: "array",
        items: { type: "string" },
        description: "Names of the held items of the produced items, in the order of produced_items; an item with no entry, or an empty one, is held with no name.",
      },
    },
    required: ["holder", "transformation_type", "name"],
    additionalProperties: false,
  },
  async run(params, context) {
    const type = await transformationTypeOf(context, params.transformation_type);
    const transformation = await insertTransformation(context, params.holder, type.id, { name: params.name });
    const consumed = unique(params.consumed_items) ?? [];
    const produced = unique(params.produced_items) ?? [];
    const lines: TransformationLineSummary[] = [];
    for (const [role, items, names] of [
      ["consumed", consumed, params.consumed_names ?? []],
      ["produced", produced, params.produced_names ?? []],
    ] as const) {
      for (const [index, item] of items.entries()) {
        const held = await holdItem(context, params.holder, item, { name: names[index] || undefined });
        lines.push(summarizeLine(await insertLine(context, transformation.id, held.id, role)));
      }
    }
    return { transformation, lines, ...(type.created ? { created_type: type.created } : {}) };
  },
};

/** Deletes a transformation; see `scflow/delete_transformation` in the topic `scflow/actions`. */
export const deleteTransformationAction: ScflowActionDefinition<DeleteTransformationParams, { id: string }> = {
  id: "scflow/delete_transformation",
  writes: ["transformation", "transformation_line"],
  destructive: true,
  title: "Delete a transformation",
  description:
    "Deletes a transformation with its lines and notes, and returns its id. The held items that its lines used are kept. " +
    "The cascade parameter is accepted for consistency with the other delete actions and changes nothing.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("transformation", "Id or name of the transformation to delete."),
      cascade: cascadeParam("Has no effect: the lines and the notes of a transformation are always deleted with it."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.transformation", params.id);
    return { id: params.id };
  },
};

/** Deletes a transformation type; see `scflow/delete_transformation_type` in the topic `scflow/actions`. */
export const deleteTransformationTypeAction: ScflowActionDefinition<DeleteTransformationTypeParams, { id: string }> = {
  id: "scflow/delete_transformation_type",
  writes: ["transformation", "transformation_line", "transformation_type"],
  destructive: true,
  title: "Delete a transformation type",
  description:
    "Deletes a transformation type. It is refused while transformations have this type, unless cascade is true, which deletes " +
    "those transformations first, with their lines and notes.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("transformation_type", "Id or name of the transformation type to delete."),
      cascade: cascadeParam("When true, also deletes the transformations of this type with their lines and notes."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.transformation_type", params.id, params.cascade);
    return { id: params.id };
  },
};

/** The actions of the lot transformations and processes, in catalog order. */
export const TRANSFORMATION_ACTIONS = [
  createTransformationTypeAction,
  createTransformationAction,
  connectTransformationLineAction,
  defineProcessAction,
  deleteTransformationAction,
  deleteTransformationTypeAction,
  updateTransformationAction,
  moveTransformationLineAction,
  disconnectTransformationLineAction,
] as const;

/** Creates a transformation. */
async function insertTransformation(
  context: ActionAccess,
  holder: string,
  type: string,
  extra: Record<string, unknown>,
): Promise<TransformationSummary> {
  const { after } = await context.runCommand(context.locator, {
    kind: "create",
    schema: "scflow.transformation",
    input: { ...extra, type, holder },
  });
  return summarizeTransformation(context, after[0] as unknown as Instance);
}

async function summarizeTransformation(context: ActionAccess, transformation: Instance): Promise<TransformationSummary> {
  return {
    id: transformation.id,
    name: transformation.name as string,
    reference: await context.referenceOf("scflow.transformation", transformation.id),
    type: transformation.type as string,
    holder: transformation.holder as string,
  };
}

/** Deletes a transformation that has no line of `role` left, and says so. */
async function deleteIfEmptied(context: ActionAccess, transformation: string, role: string): Promise<{ deleted_transformation?: string }> {
  const { after } = await context.runCommand(context.locator, {
    kind: "query",
    schema: "scflow.transformation_line",
    filters: { transformation, role },
  });
  if (after.length > 0) return {};
  await deleteById(context, "scflow.transformation", transformation);
  return { deleted_transformation: transformation };
}

/** Returns the line of a transformation for a held item and a role, and creates it when it does not exist. */
async function insertLine(
  context: ActionAccess,
  transformation: string,
  heldItem: string,
  role: string,
  tags?: string[],
): Promise<Instance> {
  const existing = await context.runCommand(context.locator, {
    kind: "query",
    schema: "scflow.transformation_line",
    filters: { transformation, held_item: heldItem, role },
  });
  if (existing.after.length > 0) {
    return existing.after[0] as unknown as Instance;
  }
  const { after } = await context.runCommand(context.locator, {
    kind: "create",
    schema: "scflow.transformation_line",
    input: { transformation, held_item: heldItem, role, ...(tags === undefined ? {} : { tags }) },
  });
  return after[0] as unknown as Instance;
}

function summarizeLine(line: Instance): TransformationLineSummary {
  return {
    id: line.id,
    transformation: line.transformation as string,
    held_item: line.held_item as string,
    role: line.role as string,
  };
}
