import { type Instance } from "./refs.js";
import { type ActionAccess, type ScflowActionDefinition, localizedTextParam, textParam, nullableRefParam, cascadeParam, refParam, tagsParam, unique } from "./params.js";
import { createActor } from "../actors.js";
import { checkRouteLegsAtActor } from "./routes.js";
import { deleteById } from "./delete-impact.js";
import { localizedText } from "./text.js";

/** A text parameter: a string, or a map of language to string. */
type Text = string | Record<string, string>;

/** Parameters of `scflow/create_scope`. */
export interface CreateScopeParams {
  name: Text;
  description?: Text;
  parent_scope?: string;
  owner_actor?: string;
  type?: string;
  tags?: string[];
}

/** Parameters of `scflow/update_scope`. */
export interface UpdateScopeParams {
  id: string;
  name?: Text;
  description?: Text;
  type?: string;
  tags?: string[];
}

/** Parameters of `scflow/create_scope_type`. */
export interface CreateScopeTypeParams {
  name: Text;
  description?: Text;
  tags?: string[];
}

/** Parameters of `scflow/delete_scope_type`. */
export interface DeleteScopeTypeParams {
  id: string;
  cascade?: boolean;
}

/** Parameters of `scflow/create_actor_type`. */
export interface CreateActorTypeParams {
  name: Text;
  domains?: string[];
  description?: Text;
  tags?: string[];
}

/** Parameters of `scflow/create_actor`. */
export interface CreateActorParams {
  name: string;
  type: string;
  scope?: string;
  inside?: string;
  location?: string;
  description?: Text;
  tags?: string[];
}

/** Parameters of `scflow/update_actor`. */
export interface UpdateActorParams {
  id: string;
  name?: string;
  description?: Text;
  type?: string;
  scope?: string;
  location?: string | null;
  tags?: string[];
}

/** Parameters of `scflow/delete_actor`. */
export interface DeleteActorParams {
  id: string;
  cascade?: boolean;
}

/** Parameters of `scflow/delete_actor_type`. */
export interface DeleteActorTypeParams {
  id: string;
  cascade?: boolean;
}

/** Parameters of `scflow/delete_scope`. */
export interface DeleteScopeParams {
  id: string;
  cascade?: boolean;
}

/** The result of an action that creates or updates an actor. */
export interface ActorSummary {
  id: string;
  name: string;
  /** The name as short as it stays unambiguous, with its parents when another actor shares it; use it to refer to the actor. */
  reference: string;
  type: string;
  scope?: string;
  location?: string;
}

/** The result of `scflow/create_scope` and `scflow/update_scope`. */
export interface ScopeSummary {
  id: string;
  name: Record<string, string>;
  /** The scope this scope is a lane of; absent for an interior. */
  parent_scope?: string;
  /** The actor this scope is the interior of; absent for a lane. */
  owner_actor?: string;
  /** The type of the scope; absent for an interior and for the global scope. */
  type?: string;
}

/** The result of `scflow/create_scope_type`. */
export interface ScopeTypeSummary {
  id: string;
  name: Record<string, string>;
}

/** The result of `scflow/create_actor_type`. */
export interface ActorTypeSummary {
  id: string;
  name: Record<string, string>;
  domains: string[];
}

/** Creates a scope; see `scflow/create_scope` in the topic `scflow/actions`. */
export const createScopeAction: ScflowActionDefinition<CreateScopeParams, ScopeSummary> = {
  id: "scflow/create_scope",
  writes: ["scope"],
  title: "Create a scope",
  description:
    "Creates a scope and returns it. A scope is a lane of another scope (parent_scope: SOURCE, MAKE, DELIVER, a region) or the interior of an actor " +
    "(owner_actor: the lines of a plant), never both; with neither it is a lane of the global scope. An actor owns at most one interior. " +
    "A lane has a mandatory type (a region, a market, a partner), an interior has none.",
  parameters: {
    type: "object",
    properties: {
      name: localizedTextParam("Name of the scope, a string or a map of language to string."),
      description: localizedTextParam("Markdown description of the scope."),
      parent_scope: refParam("scope", "Id or name of the scope this scope is a lane of; the global scope when neither parent_scope nor owner_actor is given."),
      owner_actor: refParam("actor", "Id or name of the actor this scope is the interior of, the scope that holds its inner actors."),
      type: refParam("scope_type", "Id or name of the scope type; required for a lane, refused for an interior."),
      tags: tagsParam("Tags of the scope."),
    },
    required: ["name"],
    additionalProperties: false,
  },
  async run(params, context) {
    const input: Record<string, unknown> = { name: await localizedText(context, params.name) };
    if (params.description !== undefined) {
      input.description = await localizedText(context, params.description);
    }
    if (params.parent_scope !== undefined && params.owner_actor !== undefined) {
      throw new Error("a scope is a lane of a scope or the interior of an actor, never both: give parent_scope or owner_actor");
    }
    if (params.owner_actor !== undefined) {
      if (params.type !== undefined) {
        throw new Error("the interior of an actor has no type: only a lane of another scope has one");
      }
      input.owner_actor = params.owner_actor;
    } else {
      if (params.type === undefined) {
        throw new Error("a scope that is a lane of another scope must have a type: give type, or owner_actor for the interior of an actor");
      }
      input.parent_scope = params.parent_scope ?? (await globalScopeId(context));
      input.type = params.type;
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      input.tags = tags;
    }
    const { after } = await context.runCommand(context.locator, { kind: "create", schema: "scflow.scope", input });
    const scope = after[0] as unknown as Instance;
    return {
      id: scope.id,
      name: scope.name as Record<string, string>,
      ...(scope.parent_scope ? { parent_scope: scope.parent_scope as string } : {}),
      ...(scope.owner_actor ? { owner_actor: scope.owner_actor as string } : {}),
      ...(scope.type ? { type: scope.type as string } : {}),
    };
  },
};

/** Updates a scope; see `scflow/update_scope` in the topic `scflow/actions`. */
export const updateScopeAction: ScflowActionDefinition<UpdateScopeParams, ScopeSummary> = {
  id: "scflow/update_scope",
  writes: ["scope"],
  title: "Update a scope",
  description:
    "Changes the name, description, type or tags of a scope and returns it. Only the given properties change. " +
    "The name stays unique among the scopes that share its container, so a name already taken by a sibling is refused. " +
    "The interior of an actor takes no new name, because it is the detail of its actor: rename the actor instead. " +
    "The type is that of a lane; the interior of an actor and the global scope have none, so a type is refused for them.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("scope", "Id or name of the scope to update."),
      name: localizedTextParam("New name of the scope, a string or a map of language to string; each given language replaces the same language, the others are kept."),
      description: localizedTextParam("New Markdown description; each given language replaces the same language, the others are kept."),
      type: refParam("scope_type", "Id or name of the new scope type; only a lane of another scope has one."),
      tags: tagsParam("New tags; they replace the current ones."),
    },
    required: ["id"],
    minProperties: 2,
    additionalProperties: false,
  },
  async run(params, context) {
    const patch: Record<string, unknown> = {};
    if (params.name !== undefined || params.type !== undefined) {
      const { after: current } = await context.runCommand(context.locator, { kind: "query", schema: "scflow.scope", filters: { id: params.id } });
      const scope = current[0] as unknown as Instance | undefined;
      if (params.name !== undefined && scope?.owner_actor) {
        throw new Error("the interior of an actor takes no new name: it is the detail of its actor, so rename the actor instead");
      }
      if (params.type !== undefined && !scope?.parent_scope) {
        throw new Error("the interior of an actor and the global scope have no type: only a lane of another scope has one");
      }
    }
    if (params.name !== undefined) {
      patch.name = { set: await localizedText(context, params.name) };
    }
    if (params.type !== undefined) {
      patch.type = params.type;
    }
    if (params.description !== undefined) {
      patch.description = { set: await localizedText(context, params.description) };
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      patch.tags = tags;
    }
    const { after } = await context.runCommand(context.locator, {
      kind: "update",
      schema: "scflow.scope",
      filters: { id: params.id },
      input: patch,
    });
    const scope = after[0] as unknown as Instance;
    return {
      id: scope.id,
      name: scope.name as Record<string, string>,
      ...(scope.parent_scope ? { parent_scope: scope.parent_scope as string } : {}),
      ...(scope.owner_actor ? { owner_actor: scope.owner_actor as string } : {}),
      ...(scope.type ? { type: scope.type as string } : {}),
    };
  },
};

/** Creates a scope type; see `scflow/create_scope_type` in the topic `scflow/actions`. */
export const createScopeTypeAction: ScflowActionDefinition<CreateScopeTypeParams, ScopeTypeSummary> = {
  id: "scflow/create_scope_type",
  writes: ["scope_type"],
  title: "Create a scope type",
  description:
    "Creates a scope type, what a lane of the network means such as a region, a market, a subsidiary or a partner, and returns it. " +
    "Every lane has one; the interior of an actor and the global scope have none.",
  parameters: {
    type: "object",
    properties: {
      name: localizedTextParam("Name of the scope type, a string or a map of language to string."),
      description: localizedTextParam("Markdown description of the scope type."),
      tags: tagsParam("Tags of the scope type."),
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
    const { after } = await context.runCommand(context.locator, { kind: "create", schema: "scflow.scope_type", input });
    const type = after[0] as unknown as Instance;
    return { id: type.id, name: type.name as Record<string, string> };
  },
};

/** Deletes a scope type; see `scflow/delete_scope_type` in the topic `scflow/actions`. */
export const deleteScopeTypeAction: ScflowActionDefinition<DeleteScopeTypeParams, { id: string }> = {
  id: "scflow/delete_scope_type",
  writes: ["actor", "flow", "item_at_actor", "source", "demand", "transformation", "transformation_line", "conversion", "route_stop", "scope", "scope_type"],
  destructive: true,
  title: "Delete a scope type",
  description:
    "Deletes a scope type. It is refused while scopes have this type, unless cascade is true, which deletes those scopes first, " +
    "each with the cascade of scflow/delete_scope.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("scope_type", "Id or name of the scope type to delete."),
      cascade: cascadeParam("When true, also deletes the scopes of this type with their lanes, their actors and what hangs on them."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.scope_type", params.id, params.cascade);
    return { id: params.id };
  },
};

/** Creates an actor type; see `scflow/create_actor_type` in the topic `scflow/actions`. */
export const createActorTypeAction: ScflowActionDefinition<CreateActorTypeParams, ActorTypeSummary> = {
  id: "scflow/create_actor_type",
  writes: ["actor_type"],
  title: "Create an actor type",
  description:
    "Creates an actor type with the flow domains its actors can exchange, and returns it.",
  parameters: {
    type: "object",
    properties: {
      name: localizedTextParam("Name of the actor type, a string or a map of language to string."),
      domains: {
        type: "array",
        items: { type: "string", enum: ["physical", "information", "financial", "service"] },
        minItems: 1,
        default: ["physical"],
        description: "Flow domains of the type; physical when omitted.",
      },
      description: localizedTextParam("Markdown description of the actor type."),
      tags: tagsParam("Tags of the actor type."),
    },
    required: ["name"],
    additionalProperties: false,
  },
  async run(params, context) {
    const name = await localizedText(context, params.name);
    const domains = unique(params.domains) ?? ["physical"];
    const input: Record<string, unknown> = { name, domains };
    if (params.description !== undefined) {
      input.description = await localizedText(context, params.description);
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      input.tags = tags;
    }
    const { after } = await context.runCommand(context.locator, { kind: "create", schema: "scflow.actor_type", input });
    const type = after[0] as unknown as Instance;
    return {
      id: type.id,
      name: type.name as Record<string, string>,
      domains: type.domains as string[],
    };
  },
};

/** Creates an actor; see `scflow/create_actor` in the topic `scflow/actions`. */
export const createActorAction: ScflowActionDefinition<CreateActorParams, ActorSummary> = {
  id: "scflow/create_actor",
  writes: ["actor", "scope"],
  title: "Create an actor",
  description:
    "Creates an actor of a given type in the network, optionally in a scope and at a location, and returns it. " +
    "The scope defaults to the global scope; the location has no default. To put the actor inside another actor, such as a line in a plant, give inside: " +
    "the actor takes the interior of that actor, which is created when the actor has none. Give scope or inside, never both.",
  parameters: {
    type: "object",
    properties: {
      name: textParam("Name of the actor, unique among the actors of the same level: the global level, or the interior of one actor, lanes included."),
      type: refParam("actor_type", "Id or name of the actor type."),
      scope: refParam("scope", "Id or name of the containing scope; the global scope when omitted."),
      inside: refParam("actor", "Id or name of the actor whose interior holds the new actor, to put it in a plant rather than in a lane of the current scope; the interior is created when it does not exist. Exclusive with scope."),
      location: refParam("location", "Id or name of the location of the actor; none when omitted."),
      description: localizedTextParam("Markdown description of the actor."),
      tags: tagsParam("Tags of the actor."),
    },
    required: ["name", "type"],
    additionalProperties: false,
  },
  async run(params, context) {
    const name = params.name;
    const input: Parameters<typeof createActor>[2] = { name, type: params.type };
    if (params.scope !== undefined) {
      input.scope = params.scope;
    }
    if (params.inside !== undefined) {
      input.inside = params.inside;
    }
    if (params.location !== undefined) {
      input.location = params.location;
    }
    if (params.description !== undefined) {
      input.description = await localizedText(context, params.description);
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      input.tags = tags;
    }
    return summarizeActor(context, await createActor(context, context.locator, input) as Instance);
  },
};

/** Updates an actor; see `scflow/update_actor` in the topic `scflow/actions`. */
export const updateActorAction: ScflowActionDefinition<UpdateActorParams, ActorSummary> = {
  id: "scflow/update_actor",
  writes: ["actor"],
  title: "Update an actor",
  description:
    "Changes the name, description, type, scope, location or tags of an actor and returns it. Only the given properties change; " +
    "location accepts null to clear the relation. A change that breaks a rule on the held items or the flows of the actor is refused, " +
    "and so is a move to another scope that makes a flow or a leg of a route leave its level.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("actor", "Id or name of the actor to update."),
      name: textParam("New name of the actor."),
      description: localizedTextParam("New Markdown description; each given language replaces the same language, the others are kept."),
      type: refParam("actor_type", "Id or name of the new actor type."),
      scope: refParam("scope", "Id or name of the new scope."),
      location: nullableRefParam("location", "Id or name of the new location, or null to remove the location of the actor."),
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
      patch.type = params.type;
    }
    if (params.scope !== undefined) {
      patch.scope = params.scope;
    }
    if (params.location !== undefined) {
      patch.location = params.location;
    }
    const tags = unique(params.tags);
    if (tags !== undefined) {
      patch.tags = tags;
    }

    const { after } = await context.runCommand(context.locator, {
      kind: "update",
      schema: "scflow.actor",
      filters: { id: params.id },
      input: patch,
    });
    if (params.scope !== undefined) await checkRouteLegsAtActor(context, params.id);
    return summarizeActor(context, after[0] as unknown as Instance);
  },
};

/** Deletes an actor; see `scflow/delete_actor` in the topic `scflow/actions`. */
export const deleteActorAction: ScflowActionDefinition<DeleteActorParams, { id: string }> = {
  id: "scflow/delete_actor",
  writes: ["actor", "scope", "flow", "item_at_actor", "source", "demand", "transformation", "transformation_line", "conversion", "route_stop"],
  destructive: true,
  title: "Delete an actor",
  description:
    "Deletes an actor. It is refused while flows, held items, transformations, conversions, stops of routes or an interior reference the actor, unless cascade is true, " +
    "which deletes the interior with its lanes and the actors inside, recursively, the flows that leave or reach the held items of these actors, the items they hold, " +
    "their transformations and conversions, the stops of routes at them, and the notes of every deleted entity.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("actor", "Id or name of the actor to delete."),
      cascade: cascadeParam("When true, also deletes the interior, the actors inside it, the flows of the held items, the held items, the transformations, the conversions and the notes."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.actor", params.id, params.cascade);
    return { id: params.id };
  },
};

/** Deletes an actor type; see `scflow/delete_actor_type` in the topic `scflow/actions`. */
export const deleteActorTypeAction: ScflowActionDefinition<DeleteActorTypeParams, { id: string }> = {
  id: "scflow/delete_actor_type",
  writes: ["actor", "flow", "item_at_actor", "source", "demand", "transformation", "transformation_line", "conversion", "route_stop", "actor_type", "scope"],
  destructive: true,
  title: "Delete an actor type",
  description:
    "Deletes an actor type. It is refused while actors have this type, unless cascade is true, which deletes those actors " +
    "first, each with the cascade of scflow/delete_actor.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("actor_type", "Id or name of the actor type to delete."),
      cascade: cascadeParam("When true, also deletes the actors of this type with their descendants, flows, held items, transformations and notes."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await deleteById(context, "scflow.actor_type", params.id, params.cascade);
    return { id: params.id };
  },
};

/** Deletes a scope; see `scflow/delete_scope` in the topic `scflow/actions`. */
export const deleteScopeAction: ScflowActionDefinition<DeleteScopeParams, { id: string }> = {
  id: "scflow/delete_scope",
  writes: ["actor", "flow", "item_at_actor", "source", "demand", "transformation", "transformation_line", "conversion", "route_stop", "scope"],
  destructive: true,
  title: "Delete a scope",
  description:
    "Deletes a scope. It is refused while actors are assigned to it or lanes sit in it, unless cascade is true, which deletes those actors first, " +
    "each with the cascade of scflow/delete_actor, and the lanes with their own cascade. The global scope is never deleted.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("scope", "Id or name of the scope to delete."),
      cascade: cascadeParam("When true, also deletes the lanes of this scope and its actors with their interiors, flows, held items, transformations and notes."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    if (params.id === (await globalScopeId(context))) {
      throw new Error("the global scope is never deleted");
    }
    await deleteById(context, "scflow.scope", params.id, params.cascade);
    return { id: params.id };
  },
};

/** The actions of the lot actors and organization, in catalog order. */
export const ACTOR_ACTIONS = [
  createActorAction,
  updateActorAction,
  deleteActorAction,
  deleteActorTypeAction,
  deleteScopeAction,
  createActorTypeAction,
  createScopeAction,
  updateScopeAction,
  createScopeTypeAction,
  deleteScopeTypeAction,
] as const;

async function summarizeActor(context: ActionAccess, actor: Instance): Promise<ActorSummary> {
  return {
    id: actor.id,
    name: actor.name as string,
    reference: await context.referenceOf("scflow.actor", actor.id),
    type: actor.type as string,
    ...(actor.scope ? { scope: actor.scope as string } : {}),
    ...(actor.location ? { location: actor.location as string } : {}),
  };
}

/** The id of the global scope, the root of the tree of scopes that the engine creates with the dataset. */
export async function globalScopeId(context: ActionAccess): Promise<string> {
  const { after } = await context.runCommand(context.locator, { kind: "query", schema: "scflow.global_scope" });
  const global = after[0] as unknown as Instance | undefined;
  if (!global) {
    throw new Error("the dataset has no global scope");
  }
  return global.id;
}
