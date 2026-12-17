import { getInstanceOfFamily } from "./instances.js";
import { findProperty, keyPropertyName } from "./schema.js";
import type { TypeResolutionContext } from "./schemaProcessing.js";
import { derivePropertyRoles, resolveType } from "./schemaProcessing.js";
import type { Key, NormalizedProperty, NormalizedSchema, PersistenceInterface, TransientObject, TransientValue } from "./types.js";

/**
 * Whether `prop` is a derived relation: the root of the chain of another
 * relation, set by the constraint `chain_root` (see `meta-model.md`, Derived
 * relation). Its value is computed when it is read and never stored.
 */
export function isDerivedRelation(prop: NormalizedProperty): boolean {
  return typeof prop.constraints.chain_root === "string";
}

/**
 * The value of the derived relation `prop` on `instance`: follows the relation
 * `chain_root` names until it is null and gives the key of the last instance,
 * which is the instance itself when it has no parent. A chain that comes back
 * on an instance already met, which `acyclic` refuses at the end of a
 * transaction but a write in progress can hold, stops there.
 */
export async function chainRoot(
  impl: PersistenceInterface,
  rest: string,
  ctx: TypeResolutionContext,
  schema: NormalizedSchema,
  instance: TransientObject,
  prop: NormalizedProperty,
): Promise<Key> {
  const followed = findProperty(schema, prop.constraints.chain_root as string);
  const keyName = keyPropertyName(schema);
  let current: TransientObject = instance;
  let currentKey = keyName !== null && typeof current[keyName] === "string" ? (current[keyName] as string) : "";
  if (followed === undefined) return currentKey;
  const target = resolveType(followed.type, ctx);
  if (target.kind !== "relation") return currentKey;
  const targetKeyName = keyPropertyName(target.schema);
  const seen = new Set<Key>([currentKey]);
  for (;;) {
    const next: TransientValue | undefined = current[followed.name];
    if (typeof next !== "string" || seen.has(next)) return currentKey;
    const found = await getInstanceOfFamily(impl, rest, ctx, target.schema, next);
    if (found === null || typeof found !== "object" || Array.isArray(found)) return currentKey;
    seen.add(next);
    current = found as TransientObject;
    currentKey = targetKeyName !== null && typeof current[targetKeyName] === "string" ? (current[targetKeyName] as string) : next;
  }
}
