import { describe, expect, it } from "vitest";
import { setupActions } from "./actions-helpers.js";

/** A plant with two transformations: `Assemble` consumes Bolt and Nut and produces Frame; `Paint` produces Panel. */
async function world() {
  const ctx = await setupActions();
  const { run } = ctx;
  await run("scflow/create_actor_type", { name: "Site", domains: ["physical"] });
  await run("scflow/create_actor", { name: "Plant", type: "Site" });
  await run("scflow/create_actor", { name: "Annex", type: "Site" });
  await run("scflow/create_item_type", { name: "Part", domain: "physical" });
  for (const name of ["Bolt", "Nut", "Frame", "Panel", "Paint pot"]) await run("scflow/create_item", { name, type: "Part" });
  const assemble = await run("scflow/define_process", { holder: "Plant", transformation_type: "Assembly", name: "Assemble", consumed_items: ["Bolt", "Nut"], produced_items: ["Frame"] });
  const paint = await run("scflow/define_process", { holder: "Plant", transformation_type: "Assembly", name: "Paint", consumed_items: ["Paint pot"], produced_items: ["Panel"] });
  const [bolt, nut, frame] = assemble.lines as { id: string; held_item: string; role: string }[];
  return { ...ctx, assemble: assemble.transformation, paint: paint.transformation, bolt: bolt!, nut: nut!, frame: frame! };
}

describe("scflow/update_transformation", () => {
  it("renames and describes a transformation, and clears its description with null", async () => {
    const { run, query, assemble } = await world();

    const updated = await run("scflow/update_transformation", { id: "Assemble", name: "Build", description: "By hand", tags: ["manual"] });

    expect(updated).toMatchObject({ id: assemble.id, name: "Build", type: assemble.type, holder: assemble.holder });
    expect((await query("transformation", { id: assemble.id }))[0]).toMatchObject({ name: "Build", description: { en: "By hand" }, tags: ["manual"] });

    await run("scflow/update_transformation", { id: assemble.id, description: null });
    expect((await query("transformation", { id: assemble.id }))[0]!.description ?? {}).toEqual({});
  });

  it("refuses the name of another transformation of the holder", async () => {
    const { run } = await world();

    await expect(run("scflow/update_transformation", { id: "Assemble", name: "Paint" })).rejects.toThrow(/name_scope/);
  });
});

describe("scflow/disconnect_transformation_line", () => {
  it("deletes a line and keeps the transformation that still has one of its role", async () => {
    const { run, query, bolt } = await world();

    const result = await run("scflow/disconnect_transformation_line", { id: bolt.id });

    expect(result).toEqual({ id: bolt.id });
    expect(await query("transformation")).toHaveLength(2);
    expect(await query("transformation_line")).toHaveLength(4);
    expect(await query("held_item")).toHaveLength(5);
  });

  it("deletes the transformation that is left without output, with its other lines", async () => {
    const { run, query, assemble, frame } = await world();

    const result = await run("scflow/disconnect_transformation_line", { id: frame.id });

    expect(result).toEqual({ id: frame.id, deleted_transformation: assemble.id });
    expect((await query("transformation")).map((t) => t.name)).toEqual(["Paint"]);
    expect(await query("transformation_line")).toHaveLength(2);
    expect(await query("held_item")).toHaveLength(5);
  });

  it("refuses an unknown line", async () => {
    const { run } = await world();

    await expect(run("scflow/disconnect_transformation_line", { id: "missing" })).rejects.toThrow(/(designates|names) no instance/);
  });
});

describe("scflow/move_transformation_line", () => {
  it("moves an input to another transformation, with its tags and notes", async () => {
    const { run, query, bolt, paint } = await world();
    await run("scflow/add_note", { annotated: bolt.id, content: "M6" });

    const result = await run("scflow/move_transformation_line", { id: bolt.id, transformation: "Paint" });

    expect(result).toEqual({ id: bolt.id, transformation: paint.id, held_item: bolt.held_item, role: "consumed" });
    expect((await query("transformation_line", { id: bolt.id }))[0]).toMatchObject({ transformation: paint.id });
    expect(await query("note")).toHaveLength(1);
    expect(await query("transformation")).toHaveLength(2);
  });

  it("deletes the transformation that the move leaves without output", async () => {
    const { run, query, assemble, paint, frame } = await world();

    const result = await run("scflow/move_transformation_line", { id: frame.id, transformation: "Paint" });

    expect(result).toMatchObject({ id: frame.id, transformation: paint.id, deleted_transformation: assemble.id });
    expect((await query("transformation")).map((t) => t.name)).toEqual(["Paint"]);
    expect(await query("transformation_line")).toHaveLength(3);
  });

  it("returns the line the target already has, and removes the moved one", async () => {
    const { run, query, bolt, paint } = await world();
    const existing = await run("scflow/connect_transformation_line", { transformation: "Paint", held_item: bolt.held_item, role: "consumed" });

    const result = await run("scflow/move_transformation_line", { id: bolt.id, transformation: "Paint" });

    expect(result).toMatchObject({ id: existing.id, transformation: paint.id });
    expect(await query("transformation_line", { id: bolt.id })).toHaveLength(0);
  });

  it("changes nothing when the line is already there", async () => {
    const { run, query, bolt, assemble } = await world();

    const result = await run("scflow/move_transformation_line", { id: bolt.id, transformation: "Assemble" });

    expect(result).toMatchObject({ id: bolt.id, transformation: assemble.id });
    expect(await query("transformation_line")).toHaveLength(5);
  });

  it("refuses a transformation of another holder, and changes nothing", async () => {
    const { run, query, bolt, assemble } = await world();
    await run("scflow/create_transformation", { holder: "Annex", type: "Assembly", name: "Elsewhere" });

    await expect(run("scflow/move_transformation_line", { id: bolt.id, transformation: "Elsewhere" })).rejects.toMatchObject({
      code: "rule_violation",
      details: { rule: "transformation_line_holder" },
    });

    expect((await query("transformation_line", { id: bolt.id }))[0]).toMatchObject({ transformation: assemble.id });
  });
});
