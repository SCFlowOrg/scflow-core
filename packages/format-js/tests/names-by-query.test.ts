import { buildDatasetModel, createReferenceOf, createRefResolver, readModuleManifest } from "@scfloworg/core";
import { initDataset, registerPersistentFormat, runCommand } from "@scfloworg/core/testing";
import { describe, expect, it } from "vitest";
import { createJsPersistenceInterface } from "../src/index.js";

/**
 * A caller that reads names through a bare `query`, as an environment or a
 * spreadsheet does, with no access to the persistence interface: the names of
 * a schema whose `name_scope` is a path must resolve there too.
 */
const MODULE = `
name: acme:paths
namespace: paths
version: 1.0.0
mcl: ^1.0
title: Paths
schemas:
  - name: scope
    name_scope: []
    is_root:
    properties:
      - name: name
        type: string
      - name: parent_scope
        type: scope
        acyclic:
      - name: level
        type: scope
        chain_root: parent_scope
      - name: holder
        type: actor
  - name: actor
    name_scope: []
    is_root:
    properties:
      - name: name
        type: string
  - name: member
    name_scope: [scope.level.holder]
    is_root:
    properties:
      - name: name
        type: string
      - name: scope
        type: scope
`;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("names read through a query", () => {
  it("resolves and writes the reference of an instance whose name_scope is a path", async () => {
    registerPersistentFormat(createJsPersistenceInterface());
    const locator = "js:names-by-query";
    const manifest = readModuleManifest(MODULE);
    await initDataset(locator, "names", { modules: [manifest] });
    const run = (command: Parameters<typeof runCommand>[1]) => runCommand(locator, command);
    await run({ create: "paths.actor", input: [{ id: id(1), name: "acme" }] });
    await run({ create: "paths.scope", input: [{ id: id(2), name: "plant", holder: id(1) }] });
    await run({ create: "paths.scope", input: [{ id: id(3), name: "workshop", parent_scope: id(2) }] });
    await run({ create: "paths.member", input: [{ id: id(4), name: "Ada", scope: id(3) }, { id: id(5), name: "Bob", scope: id(2) }] });

    const model = buildDatasetModel([manifest]);
    const resolve = createRefResolver(model, run);
    expect((await resolve("paths.member", "Ada")).id).toBe(id(4));
    // the scope of a member is the holder of the level of its scope: `acme`
    expect((await resolve("paths.member", "acme / Bob")).id).toBe(id(5));
    const reference = createReferenceOf(model, run);
    expect(await reference("paths.member", id(4))).toBe("Ada");
  });
});
