import type { MclAccess } from "@scfloworg/core";

/** The properties of an actor to create. */
export interface CreateActorInput {
  /** Name of the actor. */
  name: string;
  /** Id of the `actor_type` of the actor. */
  type: string;
  /** Id of the scope that contains the actor; defaults to the global scope. */
  scope?: string;
  /**
   * Id of an actor whose interior holds the new actor, which is created when the actor has none.
   * Exclusive with `scope`.
   */
  inside?: string;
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
 * With `inside`, the actor takes the interior of that actor as its scope, and
 * the interior, named `Interior`, is created first when the actor has none.
 * `scope` and `inside` are exclusive. Everything that can be checked is checked
 * before the interior is created, and an action that calls this function is
 * atomic as a whole, so a failure leaves nothing behind.
 *
 * The actor is at the `location` of the input when the input gives one, and at
 * none otherwise: a location has no default.
 *
 * @returns The created actor.
 * @throws When the type, the given scope, the actor `inside` or the given location does not exist,
 * or when both `scope` and `inside` are given.
 */
export async function createActor(
  mcl: MclAccess,
  locator: string,
  input: CreateActorInput,
): Promise<Record<string, unknown>> {
  const { inside, ...rest } = input;
  if (inside !== undefined && input.scope !== undefined) {
    throw new Error("scflow/create_actor: give scope or inside, not both: inside puts the actor in the interior of another actor, scope in a scope");
  }
  const scope = inside !== undefined ? await interiorOf(mcl, locator, inside, input.type) : (input.scope ?? (await globalScopeOf(mcl, locator)));
  const { after } = await mcl.runCommand(locator, { kind: "create", schema: "scflow.actor", input: { ...rest, scope } });
  return after[0] as unknown as Record<string, unknown>;
}

/** The interior of the actor `owner`, created when the actor has none; `type` is checked first so that a bad type leaves no interior. */
async function interiorOf(mcl: MclAccess, locator: string, owner: string, type: string): Promise<string> {
  const owners = await mcl.runCommand(locator, { kind: "query", schema: "scflow.actor", filters: { id: owner } });
  if (owners.after.length === 0) {
    throw new Error(`scflow/create_actor: inside: actor "${owner}" does not exist: give the id or the name of the actor whose interior holds the new actor`);
  }
  const types = await mcl.runCommand(locator, { kind: "query", schema: "scflow.actor_type", filters: { id: type } });
  if (types.after.length === 0) {
    throw new Error(`scflow/create_actor: actor_type "${type}" does not exist`);
  }
  const existing = await mcl.runCommand(locator, { kind: "query", schema: "scflow.scope", filters: { owner_actor: owner } });
  if (existing.after.length > 0) {
    return (existing.after[0] as unknown as { id: string }).id;
  }
  const { after } = await mcl.runCommand(locator, {
    kind: "create",
    schema: "scflow.scope",
    input: { name: { en: "Interior" }, owner_actor: owner },
  });
  return (after[0] as unknown as { id: string }).id;
}

async function globalScopeOf(mcl: MclAccess, locator: string): Promise<string> {
  const { after } = await mcl.runCommand(locator, { kind: "query", schema: "scflow.global_scope" });
  const global = after[0] as unknown as { id: string } | undefined;
  if (!global) {
    throw new Error("the dataset has no global scope");
  }
  return global.id;
}
