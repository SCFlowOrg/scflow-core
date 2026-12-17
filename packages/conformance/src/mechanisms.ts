import { describe, expect, it } from "vitest";
import { readModuleManifest } from "@scfloworg/core";
import { initDataset, runCommand as runRawCommand } from "@scfloworg/core/testing";
import { uid, withIdsInCommand } from "./ids.js";

/** The schemas of the cases keyed by an id that a case gives from the name, and the relations whose values are those names. */
const KEYED = new Set(["paths.scope", "paths.root_scope", "paths.actor", "paths.member", "paths.box", "paths.unit", "paths.track", "paths.chain"]);
const RELATIONS = new Set(["parent_scope", "level", "holder", "scope", "box", "owner_unit", "source", "destination", "track", "up"]);
const runCommand = (locator: string, command: Parameters<typeof runRawCommand>[1]) => runRawCommand(locator, withIdsInCommand(command, KEYED, RELATIONS) as Parameters<typeof runRawCommand>[1]);

type Row = Record<string, unknown>;

/**
 * A small module, `acme:paths`, written to exercise the four mechanisms of
 * `packages/core/docs/spec/meta-model.md`: a derived relation (`level`, section
 * Derived relation), paths in `name_scope` (`member`, `unit`), an `acyclic`
 * through several relations (`scope_containment`) and a `unique` group that
 * counts an empty relation (`link`, against `plain_link`).
 */
type Feature = "names" | "acyclic" | "links";
const pathsModule = (features: Feature[] = [], extraSchemas = "") => `
name: acme:paths
namespace: paths
version: 1.0.0
mcl: ^1.0
title: Paths
schemas:
  - name: scope
    name_scope: []
    is_root:
${features.includes("acyclic") ? `    acyclic:
      - name: scope_containment
        message: a scope cannot contain itself, directly or through an actor
        follow: [parent_scope, holder.scope]` : ""}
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
      - name: scope
        type: scope
${features.includes("names") ? namesSchemas : ""}${features.includes("links") ? linksSchemas : ""}${extraSchemas}
`;

const namesSchemas = `  - name: member
    name_scope: [scope.level.holder]
    is_root:
    properties:
      - name: name
        type: string
      - name: scope
        type: scope
  - name: box
    name_scope: []
    is_root:
    properties:
      - name: name
        type: string
      - name: owner_unit
        type: unit
  - name: unit
    name_scope: [box.owner_unit]
    is_root:
    properties:
      - name: name
        type: string
      - name: box
        type: box
`;

const linksSchemas = `  - name: track
    name_scope: []
    is_root:
    properties:
      - name: name
        type: string
  - name: link
    is_root:
    unique:
      - name: link_unique
        properties: [source, destination, track]
        empty_counts: [track]
        message: two links between the same actors must use different tracks
    properties:
      - name: source
        type: actor
        mandatory:
      - name: destination
        type: actor
        mandatory:
      - name: track
        type: track
  - name: plain_link
    is_root:
    unique:
      - name: plain_link_unique
        properties: [source, destination, track]
    properties:
      - name: source
        type: actor
        mandatory:
      - name: destination
        type: actor
        mandatory:
      - name: track
        type: track
`;

/**
 * The four mechanisms of the meta-model: a derived relation, a path in a
 * `name_scope` entry, an `acyclic` through several relations and a `unique`
 * that counts an empty relation.
 */
export function mechanismCases(formatPrefix: string, newLocator: () => string): void {
  async function datasetWith(...features: Feature[]): Promise<string> {
    const locator = newLocator();
    await initDataset(locator, "mechanisms", { modules: [readModuleManifest(pathsModule(features))] });
    return locator;
  }

  const create = (locator: string, schema: string, input: unknown) => runCommand(locator, { create: schema, input });
  const update = (locator: string, schema: string, filters: Row, input: unknown) => runCommand(locator, { update: schema, filters, input });
  const query = async (locator: string, schema: string, filters?: Row) =>
    (await runCommand(locator, { query: schema, ...(filters ? { filters } : {}) })).after as Row[];
  const codeOf = (promise: Promise<unknown>) => promise.then(() => "ok", (e: { code?: string }) => e.code);
  const refused = async (extraSchemas: string, ...features: Feature[]) =>
    codeOf(initDataset(newLocator(), "refused", { modules: [readModuleManifest(pathsModule(features, extraSchemas))] }));
  const levelOf = async (locator: string, name: string) => (await query(locator, "paths.scope", { name }))[0].level;

  /** A plant with a workshop and a line below it, and another plant; the first plant is held by `a1`, the other by `a2`. */
  async function plants(...features: Feature[]): Promise<string> {
    const locator = await datasetWith(...features);
    await create(locator, "paths.actor", [{ name: "a1" }, { name: "a2" }]);
    await create(locator, "paths.scope", [{ name: "plant", holder: "a1" }, { name: "other", holder: "a2" }, { name: "bare" }]);
    await create(locator, "paths.scope", [{ name: "workshop", parent_scope: "plant" }]);
    await create(locator, "paths.scope", [{ name: "line", parent_scope: "workshop" }]);
    return locator;
  }

  describe(`derived relation conformance (chain_root) — ${formatPrefix}`, () => {
    it("is the root of the chain of the relation it follows, and an instance with no parent is its own root", async () => {
      const locator = await plants();
      expect(await levelOf(locator, "plant")).toBe(uid("plant"));
      expect(await levelOf(locator, "workshop")).toBe(uid("plant"));
      expect(await levelOf(locator, "line")).toBe(uid("plant"));
      expect(await levelOf(locator, "other")).toBe(uid("other"));
    });

    it("is read in a filter, like any single-valued relation", async () => {
      const locator = await plants();
      const names = (await query(locator, "paths.scope", { level: "plant" })).map((r) => r.name).sort();
      expect(names).toEqual(["line", "plant", "workshop"]);
    });

    it("follows a change of the relation it follows, for the instance and for the chains that go through it", async () => {
      const locator = await plants();
      await update(locator, "paths.scope", { name: "workshop" }, { parent_scope: null });
      expect(await levelOf(locator, "workshop")).toBe(uid("workshop"));
      expect(await levelOf(locator, "line")).toBe(uid("workshop"));
      await update(locator, "paths.scope", { name: "workshop" }, { parent_scope: "other" });
      expect(await levelOf(locator, "line")).toBe(uid("other"));
    });

    it("cannot be written", async () => {
      const locator = await plants();
      expect(await codeOf(create(locator, "paths.scope", [{ name: "new", level: "plant" }]))).toBe("constraint_violation");
      expect(await codeOf(update(locator, "paths.scope", { name: "line" }, { level: "other" }))).toBe("constraint_violation");
      expect(await levelOf(locator, "line")).toBe(uid("plant"));
    });

    it("is refused when its declaration breaks a rule of the mechanism", async () => {
      const bad = (properties: string) => `
  - name: tree
    is_root:
    properties:
      - name: up
        type: tree
        acyclic:
      - name: loose
        type: tree
      - name: size
        type: integer
${properties}
`;
      expect(await refused(bad(`      - name: root\n        type: tree\n        chain_root: loose`))).toBe("constraint_violation");
      expect(await refused(bad(`      - name: root\n        type: tree\n        chain_root: size`))).toBe("constraint_violation");
      expect(await refused(bad(`      - name: root\n        type: tree\n        chain_root: missing`))).toBe("constraint_violation");
      expect(await refused(bad(`      - name: root\n        type: tree\n        chain_root: up\n        mandatory:`))).toBe("constraint_violation");
      expect(await refused(bad(`      - name: root\n        type: tree\n        chain_root: up\n        default_value: x`))).toBe("constraint_violation");
      expect(await refused(bad(`      - name: root\n        type: tree\n        chain_root: up\n        inverse_name: below`))).toBe("constraint_violation");
      expect(await refused(bad(`      - name: count\n        type: integer\n        chain_root: up`))).toBe("constraint_violation");
      expect(await refused(bad(`      - name: root\n        type: tree\n        chain_root: up`))).toBe("ok");
    });
  });

  describe(`name_scope paths conformance — ${formatPrefix}`, () => {
    it("takes the scope from the end of a path, and falls to the dataset when the path reaches nothing", async () => {
      const locator = await datasetWith("names");
      await create(locator, "paths.unit", [{ name: "u1" }]);
      await create(locator, "paths.box", [{ name: "b1", owner_unit: "u1" }, { name: "b2" }]);
      // `x` under `u1`, and `x` in the dataset: two scopes
      await create(locator, "paths.unit", [{ name: "x", box: "b1" }, { name: "x", id: uid("x2") }]);
      // a box with no owner reaches nothing: the scope is the dataset, where `x` exists
      expect(await codeOf(create(locator, "paths.unit", [{ name: "x", id: uid("x3"), box: "b2" }]))).toBe("rule_violation");
      expect(await codeOf(create(locator, "paths.unit", [{ name: "x", id: uid("x4"), box: "b1" }]))).toBe("rule_violation");
      await create(locator, "paths.unit", [{ name: "y", box: "b2" }]);
      expect(await query(locator, "paths.unit", { name: "x" })).toHaveLength(2);
    });

    it("names the rule name_scope when two names of one scope are equal", async () => {
      const locator = await datasetWith("names");
      await create(locator, "paths.unit", [{ name: "u1" }]);
      await create(locator, "paths.box", [{ name: "b1", owner_unit: "u1" }]);
      await create(locator, "paths.unit", [{ name: "x", box: "b1" }]);
      const error = await create(locator, "paths.unit", [{ name: "x", id: uid("x2"), box: "b1" }]).catch((e) => e);
      expect(error).toMatchObject({ code: "rule_violation", details: { rule: "name_scope", schema: "paths.unit" } });
    });

    it("reads a derived relation as a step, so a name is unique under the holder of the level", async () => {
      const locator = await plants("names");
      await create(locator, "paths.member", [{ name: "x", scope: "workshop" }]);
      // `plant` and `workshop` have the same level, so the same holder, `a1`
      expect(await codeOf(create(locator, "paths.member", [{ name: "x", id: uid("x2"), scope: "plant" }]))).toBe("rule_violation");
      expect(await codeOf(create(locator, "paths.member", [{ name: "x", id: uid("x3"), scope: "line" }]))).toBe("rule_violation");
      // another level, another holder; and a level with no holder reaches nothing, so the dataset
      await create(locator, "paths.member", [{ name: "x", id: uid("x4"), scope: "other" }, { name: "x", id: uid("x5"), scope: "bare" }]);
      expect(await codeOf(create(locator, "paths.member", [{ name: "x", id: uid("x6"), scope: "bare" }]))).toBe("rule_violation");
      expect(await query(locator, "paths.member", { name: "x" })).toHaveLength(3);
    });

    it("checks the names again when a relation of a path changes the scope of an instance, and writes nothing when it refuses", async () => {
      const locator = await plants("names");
      await create(locator, "paths.member", [{ name: "x", scope: "workshop" }, { name: "x", id: uid("x2"), scope: "other" }]);
      const error = await update(locator, "paths.scope", { name: "other" }, { parent_scope: "plant" }).catch((e) => e);
      expect(error).toMatchObject({ code: "rule_violation", details: { rule: "name_scope", schema: "paths.member" } });
      expect((await query(locator, "paths.scope", { name: "other" }))[0].parent_scope).toBeNull();
      // under a level with no holder, a name is in the dataset, where no member is called `x`
      await update(locator, "paths.scope", { name: "workshop" }, { parent_scope: "bare" });
      expect(await query(locator, "paths.member", { name: "x" })).toHaveLength(2);
    });

    it("refuses a scope that leads back to its instance", async () => {
      const locator = await datasetWith("names");
      await create(locator, "paths.box", [{ name: "b2" }]);
      await create(locator, "paths.unit", [{ name: "u2" }]);
      await update(locator, "paths.box", { name: "b2" }, { owner_unit: "u2" });
      const error = await update(locator, "paths.unit", { name: "u2" }, { box: "b2" }).catch((e) => e);
      expect(error).toMatchObject({ code: "rule_violation", details: { rule: "name_scope", schema: "paths.unit" } });
    });

    it("refuses a path that is not made of single-valued relations or does not end on a schema with name_scope", async () => {
      const bad = (nameScope: string) => `
  - name: plain
    is_root:
    properties:
      - name: name
        type: string
  - name: lost
    name_scope: ${nameScope}
    is_root:
    properties:
      - name: name
        type: string
      - name: box
        type: box
      - name: other
        type: plain
`;
      expect(await refused(bad("[box.name]"), "names")).toBe("constraint_violation");
      expect(await refused(bad("[other]"), "names")).toBe("constraint_violation");
      expect(await refused(bad("[box.missing]"), "names")).toBe("constraint_violation");
      expect(await refused(bad("[box.owner_unit]"), "names")).toBe("ok");
    });
  });

  describe(`acyclic through several relations conformance (follow) — ${formatPrefix}`, () => {
    it("refuses a cycle that alternates between two schemas, naming the group", async () => {
      const locator = await datasetWith("acyclic");
      await create(locator, "paths.scope", [{ name: "s1" }]);
      await create(locator, "paths.scope", [{ name: "s2", parent_scope: "s1" }]);
      await create(locator, "paths.actor", [{ name: "a1", scope: "s2" }]);
      // s2 has s1 as parent, and s1 held by an actor of s2 would make s1 inside s2
      const error = await update(locator, "paths.scope", { name: "s1" }, { holder: "a1" }).catch((e) => e);
      expect(error).toMatchObject({ code: "rule_violation", details: { rule: "scope_containment", schema: "paths.scope" } });
      expect((await query(locator, "paths.scope", { name: "s1" }))[0].holder).toBeNull();
    });

    it("checks the cycle when the change is made on the other side of the hop", async () => {
      const locator = await datasetWith("acyclic");
      await create(locator, "paths.actor", [{ name: "a1" }]);
      await create(locator, "paths.scope", [{ name: "s1", holder: "a1" }]);
      await create(locator, "paths.scope", [{ name: "s2", parent_scope: "s1" }]);
      expect(await codeOf(update(locator, "paths.actor", { name: "a1" }, { scope: "s2" }))).toBe("rule_violation");
      // another scope for the actor leaves no cycle
      await create(locator, "paths.scope", [{ name: "s3" }]);
      await update(locator, "paths.actor", { name: "a1" }, { scope: "s3" });
      expect((await query(locator, "paths.actor", { name: "a1" }))[0].scope).toBe(uid("s3"));
    });

    it("ends a hop at a null relation and keeps the other paths of the group", async () => {
      const locator = await datasetWith("acyclic");
      await create(locator, "paths.scope", [{ name: "s1" }, { name: "s2", parent_scope: "s1" }]);
      // `s1` has no holder, `a1` has no scope: no cycle
      await create(locator, "paths.actor", [{ name: "a1" }]);
      await update(locator, "paths.scope", { name: "s1" }, { holder: "a1" });
      // the parent path of the group still refuses a cycle of parents
      expect(await codeOf(update(locator, "paths.scope", { name: "s1" }, { parent_scope: "s2" }))).toBe("rule_violation");
    });

    it("is the same as the acyclic of one relation when it follows only that relation", async () => {
      const chain = (group: string) => `
  - name: chain
    is_root:
${group}
    properties:
      - name: name
        type: string
      - name: up
        type: chain
`;
      const locator = newLocator();
      await initDataset(locator, "single", {
        modules: [readModuleManifest(pathsModule([], chain(`    acyclic:\n      - name: no_loop\n        follow: [up]`)))],
      });
      await create(locator, "paths.chain", [{ name: "a" }]);
      await create(locator, "paths.chain", [{ name: "b", up: "a" }]);
      const error = await runCommand(locator, { update: "paths.chain", filters: { name: "a" }, input: { up: "b" } }).catch((e) => e);
      expect(error).toMatchObject({ code: "rule_violation", details: { rule: "no_loop", schema: "paths.chain" } });
    });

    it("refuses a malformed group", async () => {
      const chain = (group: string) => `
  - name: chain
    is_root:
${group}
    properties:
      - name: name
        type: string
      - name: up
        type: chain
      - name: others
        type: actor
`;
      const group = (body: string) => `    acyclic:\n${body}`;
      expect(await refused(chain(group(`      - name: no_follow`)))).toBe("constraint_violation");
      expect(await refused(chain(group(`      - name: twice\n        follow: [up]\n      - name: twice\n        follow: [up]`)))).toBe("constraint_violation");
      // a path that ends on a schema other than the schema or an ancestor of it
      expect(await refused(chain(group(`      - name: elsewhere\n        follow: [others]`)))).toBe("constraint_violation");
      // a path that starts elsewhere than at the schema
      expect(await refused(chain(group(`      - name: missing\n        follow: [absent.up]`)))).toBe("constraint_violation");
      expect(await refused(chain(group(`      - name: no_words\n        message: ""\n        follow: [up]`)))).toBe("constraint_violation");
      expect(await refused(chain(group(`      - name: not_chain\n        follow: [up, others.scope.holder.scope]`)))).toBe("constraint_violation");
      expect(await refused(chain(group(`      - name: fine\n        follow: [up]`)))).toBe("ok");
    });
  });

  describe(`unique counting an empty relation conformance (empty_counts) — ${formatPrefix}`, () => {
    async function links(): Promise<string> {
      const locator = await datasetWith("links");
      await create(locator, "paths.actor", [{ name: "x" }, { name: "y" }]);
      await create(locator, "paths.track", [{ name: "r1" }]);
      return locator;
    }

    it("refuses two instances that share the group values when a relation of empty_counts is null on both", async () => {
      const locator = await links();
      await create(locator, "paths.link", [{ source: "x", destination: "y" }]);
      const error = await create(locator, "paths.link", [{ source: "x", destination: "y" }]).catch((e) => e);
      expect(error).toMatchObject({ code: "rule_violation", details: { rule: "link_unique", schema: "paths.link" } });
      expect(await query(locator, "paths.link")).toHaveLength(1);
    });

    it("counts the null as one value among others, and still compares the other values", async () => {
      const locator = await links();
      await create(locator, "paths.link", [{ source: "x", destination: "y" }, { source: "x", destination: "y", track: "r1" }, { source: "y", destination: "x" }]);
      expect(await codeOf(create(locator, "paths.link", [{ source: "x", destination: "y", track: "r1" }]))).toBe("rule_violation");
      expect(await codeOf(update(locator, "paths.link", { source: "y" }, { source: "x", destination: "y" }))).toBe("rule_violation");
      expect(await query(locator, "paths.link")).toHaveLength(3);
    });

    it("leaves a group without empty_counts as before: a null relation does not count", async () => {
      const locator = await links();
      await create(locator, "paths.plain_link", [{ source: "x", destination: "y" }, { source: "x", destination: "y" }]);
      expect(await query(locator, "paths.plain_link")).toHaveLength(2);
      await create(locator, "paths.plain_link", [{ source: "x", destination: "y", track: "r1" }]);
      expect(await codeOf(create(locator, "paths.plain_link", [{ source: "x", destination: "y", track: "r1" }]))).toBe("rule_violation");
    });

    it("refuses an empty_counts that names something other than a single-valued relation of the group", async () => {
      const thing = (unique: string) => `
  - name: thing
    is_root:
    unique:
${unique}
    properties:
      - name: size
        type: integer
      - name: labels
        type: "[string]"
      - name: actor
        type: actor
      - name: track
        type: track
`;
      expect(await refused(thing(`      - name: scalar\n        properties: [size, actor]\n        empty_counts: [size]`), "links")).toBe("constraint_violation");
      expect(await refused(thing(`      - name: outside\n        properties: [size, actor]\n        empty_counts: [track]`), "links")).toBe("constraint_violation");
      expect(await refused(thing(`      - name: unknown\n        properties: [size, actor]\n        empty_counts: [missing]`), "links")).toBe("constraint_violation");
      expect(await refused(thing(`      - name: fine\n        properties: [size, actor]\n        empty_counts: [actor]`), "links")).toBe("ok");
    });
  });

  describe(`paths through a relation to an extending schema conformance — ${formatPrefix}`, () => {
    /** `root_scope` extends `scope`: its instances are stored under their own schema, and a relation typed `scope` points at them. */
    const rootScope = `  - name: root_scope
    extends: scope
`;
    async function rooted(): Promise<string> {
      const locator = newLocator();
      await initDataset(locator, "extending", { modules: [readModuleManifest(pathsModule(["names", "acyclic"], rootScope))] });
      await create(locator, "paths.actor", [{ name: "h1" }, { name: "h2" }, { name: "a4" }]);
      await create(locator, "paths.root_scope", [{ name: "top", holder: "h1" }]);
      await create(locator, "paths.scope", [{ name: "plant", holder: "h2" }, { name: "branch", parent_scope: "top" }]);
      await create(locator, "paths.actor", [{ name: "a1", scope: "top" }, { name: "a2", scope: "branch" }]);
      return locator;
    }

    it("reads a property of the instance in a filter", async () => {
      const locator = await rooted();
      expect((await query(locator, "paths.actor", { "scope.name": "top" })).map((r) => r.name)).toEqual(["a1"]);
    });

    it("follows a derived relation through an instance of the extending schema", async () => {
      const locator = await rooted();
      expect(await levelOf(locator, "branch")).toBe(uid("top"));
      expect((await query(locator, "paths.actor", { "scope.level": uid("top") })).map((r) => r.name).sort()).toEqual(["a1", "a2"]);
    });

    it("reads a name_scope path through it, so the same name lives under two holders", async () => {
      const locator = await rooted();
      // `top` is held by h1 and `plant` by h2: two levels, two scopes of names
      await create(locator, "paths.member", [{ name: "x", scope: "branch" }, { name: "x", id: uid("x2"), scope: "plant" }]);
      expect(await codeOf(create(locator, "paths.member", [{ name: "x", id: uid("x3"), scope: "top" }]))).toBe("rule_violation");
    });

    it("follows an acyclic hop through it", async () => {
      const locator = await rooted();
      await create(locator, "paths.scope", [{ name: "s1", holder: "a4" }]);
      await update(locator, "paths.actor", { name: "h1" }, { scope: "s1" });
      // s1 is held by a4, which would be in top, held by h1, which is in s1
      const error = await update(locator, "paths.actor", { name: "a4" }, { scope: "top" }).catch((e) => e);
      expect(error).toMatchObject({ code: "rule_violation", details: { rule: "scope_containment" } });
    });
  });
}
