import { chainRoot, isDerivedRelation } from "./derivedRelation.js";
import { getInstanceOfFamily } from "./instances.js";
import type { Resolvers } from "./resolvers.js";
import { findProperty } from "./schema.js";
import { derivePropertyRoles, resolveType } from "./schemaProcessing.js";
import type { Key, NormalizedSchema, PersistenceInterface, TransientObject, TransientValue } from "./types.js";

/**
 * The instances read while following paths, by schema and key, kept for the
 * duration of one check so that an instance crossed twice is read once.
 */
export type PathMemo = Map<string, TransientObject | null>;

/**
 * The key a path of single-valued relations reaches from `raw`, an instance of
 * `schema`: the value of the last relation, read on the instance the others
 * lead to. A derived relation is a step like another (see Derived relation).
 * `null` when a step has no value, so the path reaches nothing. `memo` holds
 * the instances read on the way.
 */
export async function pathReach(
  impl: PersistenceInterface,
  rest: string,
  resolvers: Resolvers,
  schema: NormalizedSchema,
  raw: TransientObject,
  path: string,
  memo: PathMemo,
): Promise<Key | null> {
  // a relation read straight on the instance needs no other instance, nor the types of the model
  if (!path.includes(".")) {
    const own = findProperty(schema, path);
    if (own === undefined || !isDerivedRelation(own)) {
      const direct = raw[path];
      return typeof direct === "string" && direct !== "" ? direct : null;
    }
  }
  let currentSchema = schema;
  let current: TransientObject = raw;
  let value: TransientValue = null;
  const steps = path.split(".");
  for (const [i, step] of steps.entries()) {
    const prop = findProperty(currentSchema, step);
    if (!prop) return null;
    const resolved = resolveType(prop.type, resolvers.ctx);
    if (resolved.kind !== "relation") return null;
    value = isDerivedRelation(prop) ? await chainRoot(impl, rest, resolvers.ctx, currentSchema, current, prop) : (current[step] ?? null);
    if (typeof value !== "string" || value === "") return null;
    currentSchema = resolved.schema;
    const id = `${currentSchema.name}\u0000${value}`;
    if (!memo.has(id)) {
      const found = await getInstanceOfFamily(impl, rest, resolvers.ctx, currentSchema, value);
      memo.set(id, found !== null && typeof found === "object" && !Array.isArray(found) ? (found as TransientObject) : null);
    }
    const next = memo.get(id) as TransientObject | null;
    if (next === null) return i === steps.length - 1 ? value : null;
    current = next;
  }
  return typeof value === "string" ? value : null;
}

/**
 * The schemas whose instances a path of `schema` is read through: those it
 * crosses before its last step, and those a derived relation walks. A relation
 * read straight on the instance crosses none.
 */
export function pathCrosses(schema: NormalizedSchema, path: string, resolvers: Resolvers): string[] {
  const found: string[] = [];
  let current: NormalizedSchema = schema;
  const steps = path.split(".");
  for (const [i, step] of steps.entries()) {
    const prop = findProperty(current, step);
    if (!prop) break;
    const resolved = resolveType(prop.type, resolvers.ctx);
    if (resolved.kind !== "relation") break;
    current = resolved.schema;
    if (i < steps.length - 1 || isDerivedRelation(prop)) found.push(current.name);
  }
  return found;
}
