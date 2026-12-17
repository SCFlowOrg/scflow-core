import { derivePropertyRoles } from "./schemaProcessing.js";
import type { TypeResolutionContext } from "./schemaProcessing.js";
import type { Key, NormalizedSchema, PersistenceInterface, TransientValue } from "./types.js";

/**
 * The stored instance `key` of `schema`, found under `schema` or under a
 * schema extending it, which is where a persistent format stores an instance
 * of a descendant (see Relations in `meta-model.md`). A relation typed with
 * `schema` can point at such an instance, so a path that crosses the relation
 * reads it here and not with `getInstance` of the declared schema alone.
 * `null` when no instance has the key. A context that does not list the
 * extending schemas finds the instances of `schema` only.
 */
export async function getInstanceOfFamily(
  impl: PersistenceInterface,
  rest: string,
  ctx: TypeResolutionContext,
  schema: NormalizedSchema,
  key: Key,
): Promise<TransientValue | null> {
  const direct = await impl.getInstance(rest, schema.name, key, derivePropertyRoles(schema));
  if (direct !== null) return direct;
  for (const candidate of ctx.extendingSchemas?.(schema.name) ?? []) {
    if (candidate.name === schema.name) continue;
    const found = await impl.getInstance(rest, candidate.name, key, derivePropertyRoles(candidate));
    if (found !== null) return found;
  }
  return null;
}
