import type { MclAccess } from "@scfloworg/core";

/** The properties of an actor to create. */
export interface CreateActorInput {
  /** Name of the actor. */
  name: string;
  /** Id of the `actor_type` of the actor. */
  type: string;
  /** Id of the scope that classifies the actor; the actor has no scope when absent. */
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
 * The actor has the `scope` and the `location` of the input when the input gives
 * them, and none otherwise: neither has a default.
 *
 * @returns The created actor.
 * @throws When the type, the given scope or the given location does not exist.
 */
export async function createActor(
  mcl: MclAccess,
  locator: string,
  input: CreateActorInput,
): Promise<Record<string, unknown>> {
  const { after } = await mcl.runCommand(locator, { kind: "create", schema: "scflow.actor", input: { ...input } });
  return after[0] as unknown as Record<string, unknown>;
}
