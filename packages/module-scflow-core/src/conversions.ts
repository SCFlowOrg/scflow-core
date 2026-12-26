import type { MclAccess } from "@scfloworg/core";
import type { DatasetAccess } from "./actions/params.js";
import { holdItem } from "./actions/items.js";

/** What `createConversionBetween` takes of the conversion itself. */
export interface ConversionDetailsInput {
  /** Description of the conversion, per language. */
  description?: Record<string, string>;
  /** Tags of the conversion. */
  tags?: string[];
}

/** The input of {@link createConversion}. */
export interface CreateConversionInput extends ConversionDetailsInput {
  /** Id of the actor or route where the conversion takes place. */
  holder: string;
  /** Id of the item that is converted. */
  from_item: string;
  /** Id of the item that results. */
  to_item: string;
  /** Name of the held item that is consumed; empty when absent. */
  from_name?: string;
  /** Name of the held item that is produced; empty when absent. */
  to_name?: string;
}

/** The input of {@link createConversionBetween}: the two held items, by id. */
export interface CreateConversionBetweenInput extends ConversionDetailsInput {
  from_held_item: string;
  to_held_item: string;
}

/**
 * Creates one conversion between the held items of one actor or route.
 *
 * Each held item is found by the holder, the item and its name (`from_name` or
 * `to_name`, empty when absent), and created when the holder does not hold the
 * item under that name yet, as `createFlow` does. The holder and the two items
 * of the conversion are not stored: they are those of its held items.
 * The engine refuses a breach of the rules of a conversion, such as
 * `conversion_item_domain` and `conversion_unique`.
 *
 * @returns The created conversion.
 * @throws When the holder or an item does not exist, when the two held items are
 *   the same one (an item turned into itself under one name), or when a rule is broken.
 */
export async function createConversion(
  mcl: MclAccess,
  locator: string,
  input: CreateConversionInput,
): Promise<Record<string, unknown>> {
  const access: DatasetAccess = {
    locator,
    runCommand: (at, command) => mcl.runCommand(at, command),
    runScript: (at, script) => mcl.runScript(at, script),
  };
  const from = await holdItem(access, input.holder, input.from_item, { name: input.from_name });
  const to = await holdItem(access, input.holder, input.to_item, { name: input.to_name });
  return createConversionBetween(mcl, locator, {
    from_held_item: from.id as string,
    to_held_item: to.id as string,
    description: input.description,
    tags: input.tags,
  });
}

/**
 * Creates one conversion between two held items that exist, given by id: the form of a sheet, which names the
 * held items and not the holder and the items. The engine refuses a breach of the rules of a conversion.
 */
export async function createConversionBetween(
  mcl: MclAccess,
  locator: string,
  input: CreateConversionBetweenInput,
): Promise<Record<string, unknown>> {
  const { from_held_item, to_held_item, description, tags } = input;
  if (from_held_item === to_held_item) {
    throw new Error("a conversion links two different held items: give a from_name or a to_name that tells them apart");
  }
  const { after } = await mcl.runCommand(locator, {
    kind: "create",
    schema: "scflow.conversion",
    input: {
      from_held_item,
      to_held_item,
      ...(description === undefined ? {} : { description: { ...description } }),
      ...(tags === undefined ? {} : { tags: [...tags] }),
    },
  });
  return after[0] as unknown as Record<string, unknown>;
}
