# Conventions of the actions

The conventions every action of `scflow:core` follows. The catalogue of the
actions, with their parameters and example calls, is generated: see
[[scflow/actions]]; the concepts they work on are in [[scflow/concepts]].

- **Identifiers**: `scflow/<action_name>` (lowercase with underscores).
- **References by name**: A parameter that designates an entity takes the keyword `ref`, which the registry resolves before the body runs with `resolveReference` of the core ([References by name](../../core/docs/references.md)): an id, which is tried first, or the name of the entity as short as it stays unambiguous, `Line 1`, or `Lyon / Line 1` when two plants have a `Line 1`. The entities that are referred to by name, the type of their name and their scope are in [Names](spec/schemas.md#names); the other entities (flow, conversion, `item_at_actor`, `route_stop`, `note`, `document_note`) are given by id. A reference that matches no entity, or several, is refused with `invalid_parameters`, and the error of an ambiguity lists the full qualified names of the candidates. The description of every reference parameter tells an assistant to give a name as short as it stays unambiguous, never an id it was not given, and that a localized name may be given in any language, but is written in the source language of the project. A result that returns an actor or a transformation gives its `reference`, qualified when the short name is shared, so that a caller can reuse it. The schemas referred to by name are listed in the generated topic `scflow/names`.
- **Atomic Transactions**: An action either succeeds completely or rolls back without leaving partial mutations in the model dataset. The action opens no transaction itself: the host runs it inside one.
- **Multilingual Support**: Localized text fields (the `name` of a type or of a scope, the `description`, the `schedule` of a route) accept either a plain string or a localized map `Record<string, string>`; the `name` of an actor, an item, a route, a transformation or a location is a plain string. An action receives no active language, so a plain string `s` is stored in the source language of the dataset, the first of its `languages`: `{ fr: s }` for `["fr", "en"]`, and `{ en: s }` when the dataset states none.
- **Parameter validation**: The registry checks `parameters` against their JSON Schema before the body runs and refuses a breach with `invalid_parameters`, so a body validates nothing by hand.
- **CRUD parameters**: An action that takes the place of a CRUD operation of a schema, named by the `crud` of that schema, follows the CRUD parameters of the meta-model (Action): a create takes the property names, an update takes `id` and the property names, and a delete takes `id` and `cascade`. A create takes every property of its schema, `tags` included.
- **Write limit**: Each action declares the schemas it writes in `writes`; a write outside them is refused with `write_not_declared`.
- **Read actions**: An action that only queries declares `kind: "read"`. The host runs it outside any undo transaction, so it writes nothing. The other actions are mutations (`kind: "action"`, the default).

### Rules

The [network rules](spec/implementation.md#network-rules) are declared on the schemas. The engine checks them at the end of the transaction of an action, and a breach refuses the whole action with `rule_violation`, whose details give `rule`, `schema` and `key`. A change of any instance that a rule reads is covered: changing the type of an actor or of an item is refused when an item it holds or carries no longer fits. A rule only refuses, so the actions still write what a rule requires, such as the holdings of the two ends of a flow. The rule `route_serves_flow` compares the positions of the stops of a route, which a declared rule cannot: the actions that can break it check it and throw an error that names it, which rolls the action back as a `rule_violation` does. So do the actions that can break `route_leg_in_level`, which reads the order of the stops of a route: `scflow/add_route_stop`, `scflow/update_route_stop`, `scflow/remove_route_stop`, `scflow/create_route_from_flows` and `scflow/update_actor`, which moves an actor to another scope.

### Scopes

The scopes form a tree. The global scope, which exists with the dataset and is never deleted, is its root; every other scope is either a lane of one scope (`parent_scope`) or the interior of one actor (`owner_actor`), never both: `scflow/create_scope` takes one of the two and makes a lane of the global scope when it takes neither. A lane has a type, an instance of `scope_type` such as a region, a market or a partner, which `scflow/create_scope` requires and `scflow/update_scope` can change; the interior of an actor and the global scope have none. An actor is always in one scope, the global scope when `scflow/create_actor` is given none; `inside` puts it in the interior of another actor, which the action creates when the actor has none, and is never given with `scope`. The level of a scope is the interior it sits in, or the global scope; the names of the actors of a level are unique within it, and a name is qualified by the actor that owns the level, such as `Lyon / Line 1`.

### Deletion and cascade

Every delete action, `scflow/remove_note`, `scflow/remove_document_note` and `scflow/release_held_item` included, takes `id` and `cascade` (boolean, default `false`). `scflow/delete_flow`, `scflow/delete_flow_type`, `scflow/remove_note` and `scflow/remove_document_note` accept `cascade` for consistency and it changes nothing: deleting a flow type keeps its flows and clears their type. With `cascade: true`, `scflow/release_held_item` deletes the transformation lines that use the record. Without `cascade`, the action throws an error that counts the dependents and deletes nothing. With it, the action deletes the dependents first, in dependency order (flows, transformation lines, conversions, held items, transformations, actors with the scopes they own from the deepest interior to the root, items), then the target, so the engine never meets a restricted reference.

The notes of an entity are owned by it: deleting an entity deletes its notes, whatever `cascade` says, and a delete action never lists them as dependents. A deletion therefore removes the notes of the target and of every dependent it deletes.

### Document notes

The actions of the [document notes](spec/document-notes.md#document-note):

| Action | Parameters | Result |
| --- | --- | --- |
| `scflow/add_document_note` | `title`, `content`, `position?` | the document note |
| `scflow/update_document_note` | `id`, and at least one of `title`, `content`, `position` | the document note |
| `scflow/remove_document_note` | `id`, `cascade?` | `{ id }` |
| `scflow/find_document_notes` | none | every document note, `[{ id, title, content, position }]`, sorted by `position` |

- `title` and `content` follow Multilingual Support above; an update replaces the given languages and keeps the others.
- `position` runs from 1. `scflow/add_document_note` puts the note last when it is omitted; when it is given, the notes from that position on move one place down. It is at most the number of notes plus 1.
- `scflow/update_document_note` with a `position`, at most the number of notes, moves the note; the others keep their order.
- `scflow/remove_document_note` moves the following notes one place up.
- `scflow/find_document_notes` is a read action.
