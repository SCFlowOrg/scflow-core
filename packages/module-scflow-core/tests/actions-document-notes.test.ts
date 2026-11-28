import { describe, expect, it } from "vitest";
import { ACTIONS } from "../src/index.js";
import { setupActions as setup } from "./actions-helpers.js";

type Ctx = Awaited<ReturnType<typeof setup>>;

const add = (ctx: Ctx, title: string, position?: number) =>
  ctx.run("scflow/add_document_note", { title, content: `About ${title}`, ...(position ? { position } : {}) });

/** The titles and positions of the document notes, as the find action lists them. */
async function list(ctx: Ctx): Promise<[number, string][]> {
  const notes = await ctx.run<Record<string, any>[]>("scflow/find_document_notes", {});
  return notes.map((note) => [note.position, note.title.en]);
}

/** A dataset with the document notes "A", "B" and "C", in that order. */
async function withNotes() {
  const ctx = await setup();
  const a = await add(ctx, "A");
  const b = await add(ctx, "B");
  const c = await add(ctx, "C");
  return { ...ctx, a, b, c };
}

describe("document note actions", () => {
  it("declares four actions, of which only find_document_notes reads", () => {
    const actions = ACTIONS.filter((action) => /document_notes?$/.test(action.id));

    expect(actions.map((action) => [action.id, action.kind ?? "action"])).toEqual([
      ["scflow/add_document_note", "action"],
      ["scflow/update_document_note", "action"],
      ["scflow/remove_document_note", "action"],
      ["scflow/find_document_notes", "read"],
    ]);
  });
});

describe("scflow/add_document_note", () => {
  it("adds a note about no entity and returns it, last in the list", async () => {
    const ctx = await setup();

    const first = await add(ctx, "Context");
    const second = await add(ctx, "Assumptions");

    expect(first).toEqual({ id: first.id, title: { en: "Context" }, content: { en: "About Context" }, position: 1 });
    expect(typeof first.id).toBe("string");
    expect(second.position).toBe(2);
  });

  it("stores plain strings in the source language and keeps maps as given", async () => {
    const ctx = await setup({ languages: ["fr", "en"] });

    const plain = await ctx.run("scflow/add_document_note", { title: "Contexte", content: "Réseau" });
    const mapped = await ctx.run("scflow/add_document_note", {
      title: { fr: "Hypothèses", en: "Assumptions" },
      content: { en: "None" },
    });

    expect(plain).toMatchObject({ title: { fr: "Contexte" }, content: { fr: "Réseau" } });
    expect(mapped).toMatchObject({ title: { fr: "Hypothèses", en: "Assumptions" }, content: { en: "None" } });
  });

  it("allows two notes with the same title", async () => {
    const ctx = await setup();

    await add(ctx, "Context");
    await add(ctx, "Context");

    expect(await list(ctx)).toEqual([
      [1, "Context"],
      [2, "Context"],
    ]);
  });

  it("inserts at a position and moves the following notes down", async () => {
    const ctx = await withNotes();

    await add(ctx, "X", 2);

    expect(await list(ctx)).toEqual([
      [1, "A"],
      [2, "X"],
      [3, "B"],
      [4, "C"],
    ]);
  });

  it("refuses a position beyond the end, and a missing or blank text", async () => {
    const ctx = await withNotes();

    await expect(add(ctx, "X", 5)).rejects.toThrow(/position 5 is beyond/);
    await expect(ctx.run("scflow/add_document_note", { title: "X" })).rejects.toThrow(/content/);
    await expect(ctx.run("scflow/add_document_note", { content: "X" })).rejects.toThrow(/title/);
    await expect(ctx.run("scflow/add_document_note", { title: " ", content: "X" })).rejects.toThrow(/title/);
    expect(await ctx.query("document_note")).toHaveLength(3);
  });
});

describe("scflow/update_document_note", () => {
  it("replaces the given languages of a text and keeps the others", async () => {
    const ctx = await withNotes();

    const updated = await ctx.run("scflow/update_document_note", { id: ctx.a.id, title: { fr: "Le A" } });

    expect(updated).toEqual({ id: ctx.a.id, title: { en: "A", fr: "Le A" }, content: { en: "About A" }, position: 1 });
  });

  it("moves a note up or down, the others keeping their order", async () => {
    const ctx = await withNotes();

    const moved = await ctx.run("scflow/update_document_note", { id: ctx.c.id, position: 1 });

    expect(moved.position).toBe(1);
    expect(await list(ctx)).toEqual([
      [1, "C"],
      [2, "A"],
      [3, "B"],
    ]);

    await ctx.run("scflow/update_document_note", { id: ctx.c.id, position: 3 });

    expect(await list(ctx)).toEqual([
      [1, "A"],
      [2, "B"],
      [3, "C"],
    ]);
  });

  it("refuses a position beyond the number of notes, and an update of nothing", async () => {
    const ctx = await withNotes();

    await expect(ctx.run("scflow/update_document_note", { id: ctx.a.id, position: 4 })).rejects.toThrow(
      /position 4 is beyond/,
    );
    await expect(ctx.run("scflow/update_document_note", { id: ctx.a.id })).rejects.toThrow();
    expect(await list(ctx)).toEqual([
      [1, "A"],
      [2, "B"],
      [3, "C"],
    ]);
  });
});

describe("scflow/remove_document_note", () => {
  it("removes a note and moves the following notes up", async () => {
    const ctx = await withNotes();

    const removed = await ctx.run("scflow/remove_document_note", { id: ctx.a.id });

    expect(removed).toEqual({ id: ctx.a.id });
    expect(await list(ctx)).toEqual([
      [1, "B"],
      [2, "C"],
    ]);
  });
});

describe("scflow/find_document_notes", () => {
  it("lists no note in a new dataset", async () => {
    const ctx = await setup();

    expect(await ctx.run("scflow/find_document_notes", {})).toEqual([]);
  });
});
