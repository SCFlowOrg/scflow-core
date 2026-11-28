import { loadInstance, type Instance } from "./refs.js";
import { cascadeParam, type ActionAccess, type ScflowActionDefinition, localizedTextParam, refParam } from "./params.js";
import { localizedText } from "./text.js";

/** Parameters of `scflow/add_document_note`. */
export interface AddDocumentNoteParams {
  title: string | Record<string, string>;
  content: string | Record<string, string>;
  position?: number;
}

/** Parameters of `scflow/update_document_note`. */
export interface UpdateDocumentNoteParams {
  id: string;
  title?: string | Record<string, string>;
  content?: string | Record<string, string>;
  position?: number;
}

/** Parameters of `scflow/remove_document_note`. */
export interface RemoveDocumentNoteParams {
  id: string;
  cascade?: boolean;
}

/** A document note as the document note actions return it. */
export interface DocumentNoteSummary {
  id: string;
  title: Record<string, string>;
  content: Record<string, string>;
  position: number;
}

/** Adds a document note; see `scflow/add_document_note` in the topic `scflow/actions`. */
export const addDocumentNoteAction: ScflowActionDefinition<AddDocumentNoteParams, DocumentNoteSummary> = {
  id: "scflow/add_document_note",
  writes: ["document_note"],
  title: "Add a document note",
  description:
    "Adds a titled Markdown note about the document as a whole, such as its context or its assumptions, and returns it. It annotates " +
    "no entity: use scflow/add_note for a note on an entity. The note goes to the given position (1 for the first note), or after the " +
    "last note when position is omitted; the notes from that position on move one place down. A plain string is stored in the source " +
    "language of the dataset; give a map of language to string for other languages.",
  parameters: {
    type: "object",
    properties: {
      title: localizedTextParam("Title of the note."),
      content: localizedTextParam("Markdown text of the note."),
      position: { type: "integer", minimum: 1, description: "Position of the note, from 1; after the last note when omitted." },
    },
    required: ["title", "content"],
    additionalProperties: false,
  },
  async run(params, context) {
    const notes = await documentNotes(context);
    const position = params.position ?? notes.length + 1;
    if (position > notes.length + 1) {
      throw new Error(`position ${position} is beyond the end of the list, which has ${notes.length} document note(s)`);
    }
    const input = {
      title: await localizedText(context, params.title),
      content: await localizedText(context, params.content),
      position,
    };
    const { after } = await context.runCommand(context.locator, { kind: "create", schema: "scflow.document_note", input });
    const note = after[0] as unknown as Instance;
    notes.splice(position - 1, 0, note);
    await renumber(context, notes);
    return summarizeDocumentNote(note);
  },
};

/** Changes or moves a document note; see `scflow/update_document_note` in the topic `scflow/actions`. */
export const updateDocumentNoteAction: ScflowActionDefinition<UpdateDocumentNoteParams, DocumentNoteSummary> = {
  id: "scflow/update_document_note",
  writes: ["document_note"],
  title: "Update a document note",
  description:
    "Changes the title or the content of a document note, or moves it to another position, and returns it. Each given language " +
    "replaces the text of the same language, the other languages are kept. When it moves, the other notes keep their order.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("document_note", "Id of the document note to update."),
      title: localizedTextParam("New title; each given language replaces the same language."),
      content: localizedTextParam("New Markdown text; each given language replaces the same language."),
      position: { type: "integer", minimum: 1, description: "New position of the note, from 1, at most the number of notes." },
    },
    required: ["id"],
    minProperties: 2,
    additionalProperties: false,
  },
  async run(params, context) {
    const patch: Record<string, unknown> = {};
    if (params.title !== undefined) patch.title = { set: await localizedText(context, params.title) };
    if (params.content !== undefined) patch.content = { set: await localizedText(context, params.content) };
    if (Object.keys(patch).length > 0) {
      await context.runCommand(context.locator, {
        kind: "update",
        schema: "scflow.document_note",
        filters: { id: params.id },
        input: patch,
      });
    }
    if (params.position !== undefined) {
      const notes = await documentNotes(context);
      if (params.position > notes.length) {
        throw new Error(`position ${params.position} is beyond the ${notes.length} document note(s)`);
      }
      const [moved] = notes.splice(
        notes.findIndex((note) => note.id === params.id),
        1,
      );
      notes.splice(params.position - 1, 0, moved as Instance);
      await renumber(context, notes);
    }
    return summarizeDocumentNote(await loadInstance(context, "scflow.document_note", params.id));
  },
};

/** Deletes a document note; see `scflow/remove_document_note` in the topic `scflow/actions`. */
export const removeDocumentNoteAction: ScflowActionDefinition<RemoveDocumentNoteParams, { id: string }> = {
  id: "scflow/remove_document_note",
  writes: ["document_note"],
  destructive: true,
  title: "Remove a document note",
  description:
    "Deletes a document note and returns its id; the following notes move one place up. The cascade parameter is accepted for " +
    "consistency with the other delete actions and changes nothing.",
  parameters: {
    type: "object",
    properties: {
      id: refParam("document_note", "Id of the document note to delete."),
      cascade: cascadeParam("Has no effect: nothing depends on a document note."),
    },
    required: ["id"],
    additionalProperties: false,
  },
  async run(params, context) {
    await context.runCommand(context.locator, { kind: "delete", schema: "scflow.document_note", filters: { id: params.id } });
    await renumber(context, await documentNotes(context));
    return { id: params.id };
  },
};

/** Lists the document notes; see `scflow/find_document_notes` in the topic `scflow/actions`. */
export const findDocumentNotesAction: ScflowActionDefinition<Record<string, never>, DocumentNoteSummary[]> = {
  id: "scflow/find_document_notes",
  writes: [],
  title: "Find the document notes",
  description:
    "Lists every note about the document as a whole, sorted by position: [{ id, title, content, position }]. Read them for the " +
    "context of the document, such as its purpose or its assumptions. It changes nothing.",
  kind: "read",
  parameters: {
    type: "object",
    properties: {},
    additionalProperties: false,
  },
  async run(_params, context) {
    return (await documentNotes(context)).map(summarizeDocumentNote);
  },
};

/** The document notes, in the order of their position. */
async function documentNotes(context: ActionAccess): Promise<Instance[]> {
  const { after } = await context.runCommand(context.locator, { kind: "query", schema: "scflow.document_note" });
  return (after as unknown as Instance[]).sort((a, b) => (a.position as number) - (b.position as number));
}

/** Gives the notes their place in the list as position, from 1. Their uniqueness is checked when the action ends. */
async function renumber(context: ActionAccess, notes: Instance[]): Promise<void> {
  for (const [index, note] of notes.entries()) {
    if (note.position === index + 1) continue;
    await context.runCommand(context.locator, {
      kind: "update",
      schema: "scflow.document_note",
      filters: { id: note.id },
      input: { position: index + 1 },
    });
  }
}

/** The summary of a document note instance. */
function summarizeDocumentNote(note: Instance): DocumentNoteSummary {
  return {
    id: note.id,
    title: note.title as Record<string, string>,
    content: note.content as Record<string, string>,
    position: note.position as number,
  };
}

/** The actions of the lot document notes, in catalog order. */
export const DOCUMENT_NOTE_ACTIONS = [
  addDocumentNoteAction,
  updateDocumentNoteAction,
  removeDocumentNoteAction,
  findDocumentNotesAction,
] as const;
