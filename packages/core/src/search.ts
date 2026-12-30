import { collectExtendingSchemas } from "./command.js";
import { modelError } from "./errors.js";
import { isFacet, mergeFacetValues } from "./facets.js";
import { META_SCHEMAS } from "./builtins.js";
import type { Resolvers } from "./resolvers.js";
import { isEmbedded, keyPropertyName } from "./schema.js";
import { derivePropertyRoles, resolveType } from "./schemaProcessing.js";
import type { Key, NormalizedProperty, NormalizedSchema, PersistenceInterface, TransientObject, TransientValue } from "./types.js";

/** Text search, per packages/core/docs/spec/typescript-reference-implementation.md#text-search. */

export interface TextSearch {
  /** A regular expression, or a plain text when `literal`. */
  pattern: string;
  literal?: boolean;
  /** Keeps the instances of these schemas and of those extending them. */
  schemas?: readonly string[];
  /** Keeps these instances and everything they own. */
  within?: readonly Key[];
  limit?: number;
  offset?: number;
}

export interface TextHit {
  schema: string;
  id: Key;
  /** Dotted when the text is in an embedded object. */
  property: string;
  /** The key of the map, for a map of texts. */
  language?: string;
  excerpt: string;
  owner?: { schema: string; id: Key };
}

export interface TextSearchResult {
  hits: TextHit[];
  total: number;
  remaining: number;
}

const MAX_PATTERN = 200;
const CONTEXT = 60;
const NOT_TEXT = new Set(["date", "date_time", "time", "uuid", "language_code"]);

/** `text` without its diacritics, and for each of its characters the index it has in `text`. */
function fold(text: string): { folded: string; origin: number[] } {
  let folded = "";
  const origin: number[] = [];
  let index = 0;
  for (const char of text) {
    for (const unit of char.normalize("NFD").replace(/\p{M}/gu, "")) {
      folded += unit;
      for (let i = 0; i < unit.length; i++) origin.push(index);
    }
    index += char.length;
  }
  origin.push(text.length);
  return { folded, origin };
}

function matcher(query: TextSearch): RegExp {
  const { pattern, literal } = query;
  if (typeof pattern !== "string" || pattern === "" || pattern.length > MAX_PATTERN) {
    throw modelError("invalid_pattern", `a pattern holds 1 to ${MAX_PATTERN} characters`);
  }
  const folded = fold(pattern).folded;
  try {
    return new RegExp(literal ? folded.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : folded, "i");
  } catch {
    throw modelError("invalid_pattern", `"${pattern}" is not a regular expression`);
  }
}

/** The text around the first match, or `undefined` when there is none. */
function excerptOf(text: string, expression: RegExp): string | undefined {
  const { folded, origin } = fold(text);
  const match = expression.exec(folded);
  if (!match) return undefined;
  const start = Math.max(0, origin[match.index] - CONTEXT);
  const end = Math.min(text.length, origin[match.index + match[0].length] + CONTEXT);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

/** Whether a scalar type, or one it extends, holds something else than text. */
function isNotText(typeName: string, resolvers: Resolvers): boolean {
  const seen = new Set<string>();
  let current: string | null | undefined = typeName;
  while (current && !seen.has(current)) {
    if (NOT_TEXT.has(current)) return true;
    seen.add(current);
    current = resolvers.scalarTypes.get(current)?.extends;
  }
  return false;
}

interface Text {
  property: string;
  language?: string;
  text: string;
}

/** Every text of `value`, an instance or an embedded object of `schema`. */
function textsOf(value: TransientObject, schema: NormalizedSchema, resolvers: Resolvers, prefix = ""): Text[] {
  const texts: Text[] = [];
  for (const prop of schema.properties as NormalizedProperty[]) {
    const stored: TransientValue | undefined = value[prop.name];
    if (stored === null || stored === undefined || prop.name === "id" || prop.constraints.enum !== undefined) continue;
    const type = resolveType(prop.type, resolvers.ctx);
    const property = prefix + prop.name;
    const items = Array.isArray(stored) ? stored : [stored];
    if (type.kind === "relation") {
      if (!isEmbedded(type.schema)) continue;
      for (const item of items) if (item !== null && typeof item === "object") texts.push(...textsOf(item as TransientObject, type.schema, resolvers, `${property}.`));
    } else if (type.kind === "map") {
      if (type.value.kind !== "scalar" || type.value.base !== "string") continue;
      for (const item of items) {
        for (const [language, text] of Object.entries(item as TransientObject)) if (typeof text === "string") texts.push({ property, language, text });
      }
    } else if (type.base === "string" && type.constraints.enum === undefined && !isNotText(prop.type, resolvers)) {
      for (const text of items) if (typeof text === "string") texts.push({ property, text });
    }
  }
  return texts;
}

interface Found {
  schema: NormalizedSchema;
  id: Key;
  instance: TransientObject;
  owner?: Key;
}

/** Searches the text of the instances of the dataset at `rest`. Reads only. */
export async function searchText(impl: PersistenceInterface, rest: string, resolvers: Resolvers, query: TextSearch): Promise<TextSearchResult> {
  const expression = matcher(query);
  let kept: Set<string> | undefined;
  if (query.schemas) {
    kept = new Set();
    for (const name of query.schemas) {
      const schema = resolvers.schemas.get(name);
      if (!schema) throw modelError("unknown_schema", `no schema "${name}"`);
      for (const s of collectExtendingSchemas(schema, resolvers)) kept.add(s.name);
    }
  }

  // Every instance is read, whatever `schemas`: `within` follows owners across schemas.
  const all = new Map<Key, Found>();
  for (const schema of resolvers.schemas.values()) {
    if (Object.hasOwn(META_SCHEMAS, schema.name) || schema.name === "import" || isEmbedded(schema) || isFacet(schema) || schema.constraints.abstract === true) continue;
    const keyName = keyPropertyName(schema) as string;
    const owners = schema.properties.filter((p) => p.constraints.owner === true);
    for (const raw of (await impl.listInstances(rest, schema.name, derivePropertyRoles(schema))) as TransientObject[]) {
      const id = raw[keyName];
      if (typeof id !== "string") continue;
      const owner = owners.map((p) => raw[p.name]).find((key): key is string => typeof key === "string");
      all.set(id, { schema, id, instance: raw, owner });
    }
  }

  const within = query.within ? new Set<Key>(query.within) : undefined;
  const isWithin = (found: Found): boolean => {
    const seen = new Set<Key>();
    for (let current: Found | undefined = found; current && !seen.has(current.id); current = current.owner === undefined ? undefined : all.get(current.owner)) {
      if (within!.has(current.id)) return true;
      seen.add(current.id);
    }
    return false;
  };

  const hits: TextHit[] = [];
  for (const found of all.values()) {
    if ((kept && !kept.has(found.schema.name)) || (within && !isWithin(found))) continue;
    const owner = found.owner === undefined ? undefined : all.get(found.owner);
    // one hit per property and language: an array gives the first of its entries that matches
    const done = new Set<string>();
    // facet values are stored apart, and read into a copy of the instance
    const instance = await mergeFacetValues(impl, rest, resolvers.ctx, found.schema, found.id, { ...found.instance });
    for (const { property, language, text } of textsOf(instance, found.schema, resolvers)) {
      const slot = `${property} ${language ?? ""}`;
      const excerpt = done.has(slot) ? undefined : excerptOf(text, expression);
      if (excerpt === undefined) continue;
      done.add(slot);
      hits.push({
        schema: found.schema.name,
        id: found.id,
        property,
        ...(language !== undefined ? { language } : {}),
        excerpt,
        ...(owner ? { owner: { schema: owner.schema.name, id: owner.id } } : {}),
      });
    }
  }

  const offset = query.offset ?? 0;
  const page = hits.slice(offset, offset + (query.limit ?? 50));
  return { hits: page, total: hits.length, remaining: Math.max(0, hits.length - offset - page.length) };
}
