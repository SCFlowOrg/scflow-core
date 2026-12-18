import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";
import type { AuthoredCommand, AuthoredScript, CommandResult, MclAccess } from "@scfloworg/core";
import { createTestingEngine } from "@scfloworg/core/testing";
import { createEnvironment } from "@scfloworg/environment";
import { createJsPersistenceInterface } from "@scfloworg/format-js";
import { defineModule } from "@scfloworg/module";
import { ACTION_BODIES } from "../src/actions/index.js";
import { docTexts, SKILL_TEXTS } from "./moduleTexts.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The module scflow:core from its sources, so these tests need no built bundle. */
const definition = defineModule(load(readFileSync(join(root, "module.yaml"), "utf8")) as never, {
  actions: ACTION_BODIES,
  skills: SKILL_TEXTS,
  docs: docTexts(),
});

let counter = 0;

/** The name of a schema of scflow:core, qualified unless it already is. */
const qualified = (schema: string) => (schema.includes(".") || schema === "dataset" ? schema : `scflow.${schema}`);

/** The command with its schema qualified, whichever form it is written in. */
function qualify(command: AuthoredCommand): AuthoredCommand {
  const form = command as unknown as Record<string, unknown>;
  const key = ["schema", "query", "create", "update", "delete"].find((k) => typeof form[k] === "string");
  return key ? ({ ...form, [key]: qualified(form[key] as string) } as unknown as AuthoredCommand) : command;
}

/**
 * Opens a dataset with the module scflow:core in an environment of its own and
 * returns helpers to run an action by id, as every caller does, to query a
 * schema and to prepare data.
 *
 * `create` and `mcl` write below the actions, to set up a state a test starts
 * from, which may be one no action can reach. They qualify the schema names.
 */
export async function setupActions(options: { languages?: string[] } = {}) {
  const format = createJsPersistenceInterface();
  const env = createEnvironment({ formats: [format] });
  const belowActions = createTestingEngine({ formats: [format] });
  env.modules.install(definition);
  counter += 1;
  const locator = `js:actions${counter}`;
  const dataset = await env.datasets.create({ locator, modules: ["scflow:core"], ...(options.languages ? { languages: options.languages } : {}) });
  // every lane has a type: this one is the type of the lanes that a test makes without saying which
  const { after: regions } = await belowActions.runCommand(locator, { create: "scflow.scope_type", input: { name: { en: "Region" } } } as unknown as AuthoredCommand);
  const region = (regions[0] as { id: string }).id;

  /**
   * The global scope is the container that a test that says nothing of it means: an actor with no scope
   * is in it, and a scope with no container is a lane of it, and a lane with no type has the type `Region`. `create` below writes nothing else than that.
   */
  async function withGlobalScope(command: AuthoredCommand): Promise<AuthoredCommand> {
    const form = command as unknown as Record<string, unknown>;
    const kind = ["schema", "query", "create"].map((k) => form[k]).find((v) => typeof v === "string") as string | undefined;
    if (form.create === undefined && form.kind !== "create") return command;
    const schema = qualified(kind ?? "");
    if (schema !== "scflow.actor" && schema !== "scflow.scope") return command;
    const { after } = await belowActions.runCommand(locator, { query: "scflow.global_scope" } as unknown as AuthoredCommand);
    const global = (after[0] as { id: string }).id;
    const fill = (entry: Record<string, unknown>) =>
      schema === "scflow.actor"
        ? { scope: global, ...entry }
        : entry.parent_scope === undefined && entry.owner_actor === undefined
          ? { parent_scope: global, type: region, ...entry }
          : entry.parent_scope !== undefined && entry.type === undefined
            ? { type: region, ...entry }
            : entry;
    const input = form.input;
    return { ...form, input: Array.isArray(input) ? input.map(fill) : fill(input as Record<string, unknown>) } as unknown as AuthoredCommand;
  }

  const mcl = {
    runCommand: async (_locator: string, command: AuthoredCommand): Promise<CommandResult> => belowActions.runCommand(locator, qualify(await withGlobalScope(command))),
    runScript: (): Promise<CommandResult> => {
      throw new Error("no script in these tests");
    },
  } as unknown as MclAccess & { runScript(locator: string, script: AuthoredScript): Promise<CommandResult> };

  const run = async <T = Record<string, any>>(id: string, params: Record<string, unknown>): Promise<T> =>
    (await dataset.run(id, params)).result as T;
  const query = async (schema: string, filters?: Record<string, unknown>) => {
    const { after } = await dataset.query({
      query: qualified(schema),
      ...(filters ? { filters } : {}),
    } as AuthoredCommand);
    return after as unknown as Record<string, any>[];
  };
  /** Creates an instance below the actions, with exactly the input given. */
  const createRaw = async (schema: string, input: Record<string, unknown>): Promise<string> => {
    const { after } = await belowActions.runCommand(locator, { create: qualified(schema), input } as unknown as AuthoredCommand);
    return (after[0] as Record<string, unknown>).id as string;
  };
  /** Creates an instance below the actions; an actor with no scope is in the global scope, and a scope with no container is a lane of it. */
  const create = async (schema: string, input: Record<string, unknown>): Promise<string> => {
    const { input: filled } = (await withGlobalScope({ create: qualified(schema), input } as unknown as AuthoredCommand)) as unknown as { input: Record<string, unknown> };
    return createRaw(schema, filled);
  };
  /** Patches an instance below the actions. */
  const update = async (schema: string, id: string, input: Record<string, unknown>): Promise<void> => {
    await belowActions.runCommand(locator, { update: qualified(schema), filters: { id }, input } as unknown as AuthoredCommand);
  };
  return { env, dataset, mcl, locator, run, query, create, createRaw, update };
}
