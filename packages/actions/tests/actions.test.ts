import { describe, expect, it } from "vitest";
import {
  ActionError,
  actionIdOfTool,
  createActionRegistry,
  createRunLog,
  runBatch,
  toAiTools,
  toolName,
  validateParameters,
} from "../src/index.js";

describe("tool names", () => {
  it("replaces the slash of an id with a hyphen, and back", () => {
    expect(toolName("scflow/create_actor")).toBe("scflow-create_actor");
    expect(actionIdOfTool("scflow-create_actor")).toBe("scflow/create_actor");
    expect(actionIdOfTool("no_hyphen")).toBeUndefined();
  });
});

describe("validateParameters", () => {
  it("checks parameters against a definition without a registry", async () => {
    const definition = {
      id: "demo/a",
      parameters: { type: "object", properties: { n: { type: "integer" } } },
    };
    expect(await validateParameters(definition, { n: 1 })).toEqual({ n: 1 });
    const error = await validateParameters(definition, { n: "x" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ActionError);
    expect((error as ActionError).code).toBe("invalid_parameters");
    expect((error as ActionError).message).toContain("/n");
  });

  it("treats format as an annotation, since no format vocabulary is loaded", async () => {
    const definition = {
      id: "demo/a",
      parameters: { type: "object", properties: { at: { type: "string", format: "date-time" } } },
    };
    expect(await validateParameters(definition, { at: "not a date" })).toEqual({
      at: "not a date",
    });
  });
});

describe("run log", () => {
  it("keeps the top-level entries of the runs and batches it is given to", async () => {
    const registry = createActionRegistry();
    registry.register({ id: "demo/a", run: () => 1 });
    registry.register({ id: "demo/b", run: (_params, trace) => trace.call("demo/a") });
    const log = createRunLog();
    await registry.run("demo/b", {}, { onEntry: log.record });
    await runBatch(registry, { commands: [{ call: "demo/a" }] }, { onEntry: log.record });
    expect(log.entries.map((e) => e.action)).toEqual(["demo/b", "demo/a"]);
    expect(log.entries[0].steps).toHaveLength(1);
  });

  it("gives the body the context the host builds from the trace", async () => {
    const registry = createActionRegistry<{ emit(c: unknown): void }>();
    registry.register({
      id: "demo/a",
      run: (_params, context) => {
        context.emit({ query: "x" });
        return "ok";
      },
    });
    const { entry } = await registry.run(
      "demo/a",
      {},
      {
        context: (trace) => ({ emit: (c: unknown) => trace.command(c, { after: [] }) }),
      },
    );
    expect(entry.steps).toEqual([{ command: { query: "x" }, result: '{"after":[]}' }]);
  });
});

describe("tools and the languages of the project", () => {
  const text = { type: "string", pattern: "\S" };
  const action = {
    id: "demo/rename",
    description: "Renames.",
    parameters: {
      type: "object",
      properties: {
        label: { anyOf: [text, { type: "object", minProperties: 1, additionalProperties: text }], description: "The label." },
        code: { type: "string", description: "A code." },
      },
    },
  };
  const descriptionOf = (tool: { inputSchema: Record<string, unknown> }, property: string) =>
    ((tool.inputSchema.properties as Record<string, { description?: string }>)[property] as { description?: string }).description;

  it("names the languages and the source language in a localized parameter only", () => {
    const [tool] = toAiTools([action], { languages: ["fr", "en"] });
    expect(descriptionOf(tool as never, "label")).toContain("fr, en");
    expect(descriptionOf(tool as never, "label")).toContain("The source language is fr");
    expect(descriptionOf(tool as never, "label")).toContain("The label.");
    expect(descriptionOf(tool as never, "code")).toBe("A code.");
  });

  it("leaves the tool as it was when the languages are not stated", () => {
    for (const options of [{}, { languages: [] }]) {
      const [tool] = toAiTools([action], options);
      expect(descriptionOf(tool as never, "label")).toBe("The label.");
    }
  });

  it("does not change the definition", () => {
    toAiTools([action], { languages: ["fr"] });
    expect((action.parameters.properties.label as { description: string }).description).toBe("The label.");
  });
});

describe("batch starting names", () => {
  const setup = () => {
    const registry = createActionRegistry();
    registry.register({ id: "demo/echo", run: (params) => params });
    return registry;
  };

  it("resolves a starting name, as a whole string and inside text", async () => {
    const { result } = await runBatch(
      setup(),
      {
        commands: [
          { call: "demo/echo", with: { whole: "${plant}", text: "Line of ${plant.id}" } },
        ],
      },
      {},
      { names: new Map([["plant", { id: "a1" }]]) },
    );
    expect(result).toEqual({ whole: { id: "a1" }, text: "Line of a1" });
  });

  it("lets the as of a step shadow a starting name, and leaves the caller's map unchanged", async () => {
    const start = new Map<string, unknown>([
      ["plant", { id: "old" }],
      ["site", "s1"],
    ]);
    const { result, names } = await runBatch(
      setup(),
      {
        commands: [
          { call: "demo/echo", with: { id: "new" }, as: "plant" },
          { call: "demo/echo", with: { id: "l1" }, as: "line" },
        ],
        result: "${plant.id}",
      },
      {},
      { names: start },
    );
    expect(result).toBe("new");
    expect([...names]).toEqual([
      ["plant", { id: "new" }],
      ["site", "s1"],
      ["line", { id: "l1" }],
    ]);
    expect([...start]).toEqual([
      ["plant", { id: "old" }],
      ["site", "s1"],
    ]);
  });

  it("carries the names of a batch to the next one", async () => {
    const registry = setup();
    const first = await runBatch(registry, {
      commands: [{ call: "demo/echo", with: { id: "a1" }, as: "plant" }],
    });
    const second = await runBatch(
      registry,
      { commands: [{ call: "demo/echo", with: { parent: "${plant.id}" } }] },
      {},
      { names: first.names },
    );
    expect(second.result).toEqual({ parent: "a1" });
    expect(second.names).not.toBe(first.names);
  });

  it("still refuses a name that is neither a starting name nor set yet", async () => {
    const error = await runBatch(
      setup(),
      { commands: [{ call: "demo/echo", with: { id: "${line.id}" } }] },
      {},
      { names: new Map([["plant", { id: "a1" }]]) },
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ActionError);
    expect((error as ActionError).code).toBe("unknown_reference");
  });
});
