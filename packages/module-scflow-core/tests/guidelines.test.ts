import { describe, expect, it } from "vitest";
import { citedActionIds } from "@scfloworg/environment";
import { setupActions } from "./actions-helpers.js";
import { GUIDELINES_TEXT } from "./moduleTexts.js";

describe("the guidelines of scflow:core", () => {
  it("are given by the environment", async () => {
    const { env } = await setupActions();

    expect(await env.guidelines.load()).toEqual([{ module: "scflow:core", instructions: GUIDELINES_TEXT }]);
  });

  it("cite only the actions of their uses", async () => {
    const { env } = await setupActions();
    const uses = env.modules.get("scflow:core")!.manifest.guidelines!.uses;

    expect(citedActionIds(GUIDELINES_TEXT).filter((id) => !uses.includes(id))).toEqual([]);
  });

  it("hold no rule about graphs or about an application", () => {
    expect(GUIDELINES_TEXT).not.toMatch(/graph|lane|current_context|scflow_/i);
  });
});
