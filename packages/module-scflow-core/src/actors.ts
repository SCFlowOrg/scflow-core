import type { MclAccess } from "@scfloworg/core";

/** The properties of an actor to create. */
export interface CreateActorInput {
  /** Name of the actor. */
  name: string;
  /** Id of the `actor_type` of the actor. */
  type: string;
  /** Id of the scope that contains the actor; defaults to the global scope. */
  scope?: string;
  /** Id of the `location` of the actor; the actor has no location when absent. */
  location?: string;
  /** Description of the actor, per language. */
  description?: Record<string, string>;
  /** Tags of the actor. */
  tags?: string[];
}

/**
 * Creates an actor and returns it.
 *
 * The actor takes `scope` when the input gives one, and the global scope
 * otherwise, since the scope of an actor is mandatory and the global scope
 * exists from the creation of the dataset.
 *
 * The actor is at the `location` of the input when the input gives one, and at
 * none otherwise: a location has no default.
 *
 * @returns The created actor.
 * @throws When the type, the given scope or the given location does not exist.
 */
export async function createActor(
  mcl: MclAccess,
  locator: string,
  input: CreateActorInput,
): Promise<Record<string, unknown>> {
  const scope = input.scope ?? (await globalScopeOf(mcl, locator));
  const { after } = await mcl.runCommand(locator, { kind: "create", schema: "scflow.actor", input: { ...input, scope } });
  return after[0] as unknown as Record<string, unknown>;
}

async function globalScopeOf(mcl: MclAccess, locator: string): Promise<string> {
  const { after } = await mcl.runCommand(locator, { kind: "query", schema: "scflow.global_scope" });
  const global = after[0] as unknown as { id: string } | undefined;
  if (!global) {
    throw new Error("the dataset has no global scope");
  }
  return global.id;
}
