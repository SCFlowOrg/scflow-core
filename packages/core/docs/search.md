# Text search

`ApiSession.searchText` finds text in the instances of a dataset: names,
descriptions, notes, tags and every other string. It is a read, above the
[filters](commands.md): it adds nothing to the command language. The rules and
the errors are in the
[specification](spec/typescript-reference-implementation.md#text-search).

```ts
const session = createEngine({ formats }).createApiSession();
const { hits, total, remaining } = await session.searchText(locator, {
  pattern: "delay|lead time",   // literal: true takes it as a plain text
  schemas: ["scflow.note"],     // optional
  within: [flowId, actorId],    // optional: these instances and what they own
  limit: 20,
});
// hits[0]: { schema: "scflow.note", id, property: "content", language: "en",
//            excerpt: "…", owner: { schema: "scflow.flow", id: flowId } }
```

- Case and diacritics are ignored: `delai` finds `Délai`.
- A hit is an instance, a property and a language. Read the instance with a
  `query` to get its whole text.
- Every call reads the instances; there is no index.
- A pattern can be slow to run: its length is limited, which does not remove the
  risk. Pass `literal: true` for text typed by a user.
