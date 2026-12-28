# Implementation

## Schemas Package

*Implementation.*

The `@scfloworg/module-scflow-core` package of the `core` repository is the module `scflow:core`. Its manifest, `module.yaml` at the root of the package, is a [module manifest](../../../core/docs/spec/meta-model.md#module) and holds the whole module in one file:

- `name: scflow:core`, `namespace: scflow`, and `mcl: ^1.0`, the range of `mcl:core` it works with. It has no other dependency.
- `version`, the version of the module, always equal to the `version` of the `package.json` of the package. A test checks it.
- `title: Supply chain flow`.
- `scalar_types` and `schemas`: the schemas and scalar types of section 3, THE SCHEMAS. Section 3 states the model and takes precedence: the manifest follows it, and a difference between the two is a defect of the manifest.
- `actions`: one declaration for each action of `ACTIONS` (see the topic `scflow/actions`), with its `id`, `title`, `description`, `kind`, `destructive`, `writes` and `parameters`. A test checks that the declarations and `ACTIONS` agree.
- `skills`: the [skills](../../../core/docs/spec/meta-model.md#skill) of the module, methods in Markdown that an AI assistant loads on demand. `scflow/image_to_model` gives the method to create or refine a model from a diagram, a sketch or a photograph; its body is `skills/image-to-model.md`. `scflow/physical_to_information_flows` gives the method to derive, from the physical network, the decoupling point and MTS, ATO, MTO or ETO situation of each product family and the information actors and flows of its forecast-to-stock, order-to-cash (up to the invoice) and S&OP processes, each process a scope, though an actor keeps the scope the model already gives it; it is chosen only to derive these from a physical network already built, not when the user dictates actors and flows or starts a model from scratch; it stops on a model with no physical flow, and its body is `skills/physical-to-information-flows.md`. The `uses` of each skill names the actions it cites. A test runs `checkSkillCitations` of `@scfloworg/environment` on every skill, so a body cites only actions of its `uses`, and schema processing checks that each of them is an action of the module.

The code of the module is its bundle, `dist/module.js`, built by `buildModule` of [`@scfloworg/module`](../../../module/docs/module-packages.md) from `src/module.ts`. Its default export is `defineModule(manifest, { actions, skills })`, which gives the body of each action of `ACTIONS` under its name, the part of its id after the slash, so every declared action has its code, and the text of the file of each skill under its name. The package publishes `module.yaml` and `skills/` with its bundle, and exports the bundle and its declaration as `@scfloworg/module-scflow-core/module` (the convention of [`@scfloworg/module`](../../../module/docs/module-packages.md), Build the bundle), so a host that bundles its modules, such as a browser, imports the module and gives it to `modules.install` of its environment. A body takes the context of the action, which an environment gives (see [`@scfloworg/environment`](../../../environment/docs/environment.md)), and its parameters, and calls `run(params, context)` of the action. The package imports only types from `@scfloworg/core`: the bundle holds no copy of the engine, and the host gives the one instance. `modules.load` of `@scfloworg/module/host` loads the module from the folder of the package; a test builds the bundle, loads it and runs a body on a dataset, and the acceptance of phase B loads it in an environment beside a module with a facet. The module has no migration: version 2.0.0 renames `display_name` to `name` in every schema, declares `name_scope`, and removes the name of `flow` and `conversion`, names the instance of transport `route` (with `route_stop` and the `route` of a flow, formerly `mode`) and its category `route_type`, as the other types are named (formerly `mode_type`, then `mode`), adds `flow_type` and the optional `type` of a flow, an incompatible change for which no migration is written, since only samples exist and they are regenerated; version 1.1.0 adds rules and defaults, a compatible change refused only for a dataset that breaks a rule, version 1.2.0 adds the skill `scflow/image_to_model`, which changes no schema, and version 1.3.0 adds the transport of flows (a category, its instance with its stops, and the optional instance of a flow), a compatible change that every existing dataset satisfies, since no flow has one. A later minor version adds the schemas `source` and `demand` and the action `scflow/inspect_balance`, a compatible change that every existing dataset satisfies, since no held item has a source or a demand: its balance reports what lacks one. Version 3.0.0, published first as 3.0.0-next.0, moves containment from the parent of an actor to the scope, which becomes a tree with a global scope and interiors, and makes a flow link two held items: it removes the parent of an actor, the default scope of an actor type, the placement of a scope in a group, the owner, the source item and the target item of a conversion, and the source, the destination and the item of a flow, and adds `parent_scope`, `owner_actor`, `global_scope`, `from_held_item` and `to_held_item` of a flow and of a conversion, and the `name` of a held item. It is an incompatible change for which no migration is written, since only samples exist and they are regenerated. Version 4.0.0, published first as 4.0.0-next.0, leaves one level: a scope only classifies actors and the scope of an actor is optional. It removes `global_scope`, `parent_scope`, `owner_actor` and `level`, makes the type of a scope mandatory and the names of actors and scopes unique in the dataset, and lets a flow join any two held items of one item. It is an incompatible change for which no migration is written, for the same reason. Version 5.0.0, published first as 5.0.0-next.0, adds the abstract schema `holder`, which `actor` and `route` extend: `item_at_actor` becomes `held_item`, with a `holder` relation where it had `actor`, the `actor` of a transformation becomes `holder`, the `domain` of a route type becomes `domains`, the names of actors and routes are unique together, and the rules `transformation_line_actor`, `conversion_same_actor` and `route_stops_hold_flow_ends` are replaced. It is an incompatible change for which no migration is written, for the same reason. While in prerelease, 5.0.0 also replaces the lead times of a stop by its times and adds the loading and unloading stops of a flow, with no migration either. It needs an engine whose rules read a property of an extending schema (see [Rules](../../../core/docs/spec/meta-model.md#rules)).

A script of the package compiles the `scalar_types` and the `schemas` of the manifest to `src/schemas.generated.ts` before each build and each test run; the generated file is not versioned. The package exports the result as `SCHEMAS`. The tests of the schemas and of the actions run on a dataset of an environment that installs the module, as every caller does.

The manifest holds the scalar types `flow_domain`, `flow_direction`, `transformation_role`, `tag`, `latitude`, `longitude`, `country_code`, `un_locode` and `stop_time`, then the schemas in the order of section 3: `annotable`, `note`, `actor_type`, `item_type`, `flow_type`, `holder`, `actor`, `flow`, `item`, `held_item`, `transformation_type`, `transformation`, `transformation_line`, `conversion`, `source`, `demand`, `route_type`, `route`, `route_stop`, `scope_type`, `scope`, `location`, `document_note`.

## SCFLOW Model Contribution

*Implementation.*

`scflow-plugin`, a plugin of the `scflow-plugins` repository (see Repository Structure), installs the module `scflow:core` in its environment with `modules.install` at start-up, and a document embeds the module when it uses it.

## Type Libraries

*Implementation.*

A type library is a dataset holding `actor_type`, `item_type`, `flow_type` and `transformation_type` instances and no other data. SCFLOW provides one base library per [flow domain](flow-model.md#flow-domain), holding the types of [Domain Type Examples](flow-model.md#domain-type-examples); an industry vertical or a company provides its own library of the same shape. A network imports the libraries it uses through [Import](../../../core/docs/spec/meta-model.md#import): imported types are read-only in the network, and its actors and items reference them through their ordinary `type` relation. A library holds no scope: a scope belongs to the one dataset whose actors it holds, so an actor type names none.

## Network Rules

*Feature.*

A flow network satisfies these twenty-one rules. Each is declared on the schema named in the table, as a [rule](../../../core/docs/spec/meta-model.md#rules) of the module, in [the schemas](schemas.md):

| Rule | Statement | Declaration | Stated in |
| --- | --- | --- | --- |
| `held_item_domain` | The item of a held item is in a domain of its holder | `checks` of `held_item` | [Held Item](flow-model.md#held-item) |
| `held_item_unique` | A holder holds a given item at most once under a given name | `unique` of `held_item` | [Held Item](flow-model.md#held-item) |
| `flow_same_item` | The two held items of a flow carry the same item | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `flow_distinct_held_items` | The two held items of a flow are two | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `flow_unique` | Two flows never link the same two held items on the same route | `unique` of `flow` | [Flow](flow-model.md#flow) |
| `flow_item_type_domain` | The item of a flow with a flow type belongs to the domain of the type | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `transformation_line_holder` | A transformation line's held item belongs to the transformation's holder, or, for a route, to an actor of its stops | `checks` of `transformation_line`, with `exists` | [Transformation](flow-model.md#transformation) |
| `transformation_line_unique` | A transformation has at most one line for a given held item and role | `unique` of `transformation_line` | [Transformation](flow-model.md#transformation) |
| `conversion_same_holder` | The two held items of a conversion belong to the same holder | `checks` of `conversion` | [Conversion](flow-model.md#conversion) |
| `conversion_distinct_held_items` | The two held items of a conversion are two | `checks` of `conversion` | [Conversion](flow-model.md#conversion) |
| `conversion_unique` | Two held items have at most one conversion between them | `unique` of `conversion` | [Conversion](flow-model.md#conversion) |
| `conversion_item_domain` | The two items of a conversion have the same domain | `checks` of `conversion` | [Conversion](flow-model.md#conversion) |
| `flow_route_source` | A flow that leaves a route travels on it and reaches an actor | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `flow_route_destination` | A flow that reaches a route travels on it and leaves an actor | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `route_stops_hold_flow_source` | The actor that a flow with a route leaves is a stop of that route | `checks` of `flow`, with `exists` | [Route](flow-model.md#route) |
| `route_stops_hold_flow_destination` | The actor that a flow with a route reaches is a stop of that route | `checks` of `flow`, with `exists` | [Route](flow-model.md#route) |
| `flow_loading_stop` | The loading stop of a flow is a stop of its route at the actor it leaves | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `flow_unloading_stop` | The unloading stop of a flow is a stop of its route at the actor it reaches | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `route_item_domain` | The domain of the item of a flow with a route is among the domains of the route type | `checks` of `flow` | [Route](flow-model.md#route) |
| `route_flow_type_domain` | The domain of the flow type of a flow with a route is among the domains of the route type | `checks` of `flow` | [Route](flow-model.md#route) |
| `route_stop_sequence_unique` | Two stops of a route never share a sequence | `unique` of `route_stop` | [Route](flow-model.md#route) |

Each of these rules declares a `message` that says in words what it requires, e.g. "the two held items of a flow must carry the same item" for `flow_same_item`. A refusal gives that message and names the instances at fault by their names or by what they link: for a flow, its two held items and its flow type, as in `the "scflow.flow" with from_held_item "Plant / Drug", to_held_item "System / Order" breaks the rule "flow_same_item": ...` (see [Rules](../../../core/docs/spec/meta-model.md#rules)).

The other constraints of the same kind, `on_delete: confirm` on the relations whose target cannot be deleted without consent, are stated on their property in [the schemas](schemas.md).

## Needs Of The Language

*Feature.*

The model asked two things of the language that the [meta-model](../../../core/docs/spec/meta-model.md) did not give. The language now gives them, designed from its own concerns, and the manifest uses them: **a `unique` that counts an empty relation as a value**, `empty_counts: [route]`, so that `flow_unique` covers a flow with no route, and **a rule path that reads a property of an extending schema**, so that a rule reads `holder.type` or `holder.route_type` through a `holder` relation.

What the model does **not** need:

- **The source, the destination and the item of a flow** are paths through the held items, `from_held_item.holder`, `to_held_item.holder` and `from_held_item.item`. A path crosses single-valued relations, so rules, filters and queries read them, and no derived relation is needed.
- **The `outgoing_flows` and `incoming_flows` of an actor** cannot be inverse relations, because an inverse crosses one relation and the flows of an actor are those of its held items. They are generated on `held_item`, and the flows of an actor are read by a query on the path `from_held_item.holder` or `to_held_item.holder`. An action that lists them for an actor does it that way.

## Route Rules Checked By Actions

*Feature.*

The rule `route_serves_flow` of [Route](flow-model.md#route) compares the positions of two stops among the stops of a route. A [rule](../../../core/docs/spec/meta-model.md#rules) has no quantifier over instances, so it cannot be declared: the actions that can break it check it before they return, and throw an error that names `route_serves_flow`, the route and the flow, which rolls the whole action back. They are the actions that write the route or the named stops of a flow (`scflow/create_flow`, `scflow/set_flow_route`, `scflow/create_route_from_flows`, `scflow/create_missing_routes`), the `bidirectional` flag of a flow or a route (`scflow/update_flow`, which also [redirects a flow](#flow-redirection), and `scflow/update_route`) and the order of the stops (`scflow/update_route_stop`, `scflow/remove_route_stop`). Adding a stop keeps the order of the others, and deleting an actor deletes the flows of its held items with its stops, so neither breaks the rule. A flow with an end held by the route is not checked: the route loads or unloads its item, and its rules put the other end at a stop. A write command run below the actions is not checked against it.

The rule `route_times_increase` cannot be declared either, for the same reason. The actions that write the times or the order of the stops (`scflow/add_route_stop`, `scflow/update_route_stop`, `scflow/create_route_from_flows`) check it: the `time` of the stops that have one never decreases from the first stop to the last, the first counting as zero when empty, and the `reverse_time` never decreases from the last stop to the first, the last counting as zero when empty.

`scflow/remove_route_stop` refuses to remove a stop that a flow names, with an error that names `flow_loading_stop` or `flow_unloading_stop`. `scflow/set_flow_route` sets both named stops, and clears the one it is not given; deleting a route clears them with the route of its flows.

A stop that is the end of no flow of its route, such as a transit hub or a truck depot where a round trip starts and ends, is a normal case: no rule applies to it, and `scflow/inspect_route` lists it among the `stops_without_flow` of the route.

## Lead Time Of A Flow

*Feature.*

`@scfloworg/module-scflow-core` exports `leadTimeOnRoute(stops, from, to, bidirectional, named?)`, a pure function, and `addDurations(durations)`. The stops are the stops of one route, `{actor, time?, reverse_time?}` in the order of their `sequence`. `named` is `{from_index?, to_index?}`: the path starts or ends at the stop of that index only.

- The forward path starts at the first stop of `from` that some later stop of `to` follows, and ends at the first such stop of `to`. Its lead time is the `time` of its end minus the `time` of its start, the first stop counting as zero when empty.
- When there is no forward path and `bidirectional` is true, the backward path is the forward path of the stops taken in reverse order: it starts at the last stop of `from` that some earlier stop of `to` precedes, and ends at the nearest such stop of `to` before it. When no stop has a `reverse_time`, its lead time is the `time` of its start minus the `time` of its end. Otherwise it is the `reverse_time` of its end minus the `reverse_time` of its start, the last stop counting as zero when empty.
- The function returns the path, its direction and its lead time, or `undefined` when there is no path. The lead time is `null` when one of the two stops has no time, or when the times go backwards.

A time is an ISO 8601 duration of the scalar type [`stop_time`](schemas.md#stop_time). A lead time, a difference of two times, is written in days, hours, minutes and seconds, a week counting 7 days and a day 24 hours, such as `P1DT4H`, and `PT0S` when the two are equal. `addDurations` sums durations component by component, years with years and hours with hours, so a sum needs no calendar: `P1D` plus `PT12H` is `P1DT12H`, and two `PT45M` make `PT90M`. The sum of no duration is `PT0S`.

The lead time of a flow is the result for its source and its destination on its route, with its named stops; a bidirectional flow also has the result for its destination and its source. On a bidirectional route the return runs between the same named stops; on a one-way round trip it starts at the unloading stop, if named, and ends at the next stop of the source. `scflow/inspect_route` returns both for every flow of a route. A flow between two actors whose route serves it always has a path, per `route_serves_flow`; a flow with an end held by the route has no path, and its lead time is unknown.

## Network Check

*Feature.*

There is no separate check of a network: the engine enforces the [Network Rules](#network-rules). Every rule refuses at the end of any transaction, with no severity levels, and is re-evaluated when a path it reads changes, so changing the type of an actor or of an item is refused when an item it holds or carries no longer fits. A breach refuses the whole transaction with `rule_violation`, whose details give the name of the rule, the schema and the key of the instance.

A network is therefore valid after every transaction, and a change that goes through an invalid state is made in one transaction: in a batch, for example, the type of an actor changes and the held items that no longer fit it are released together. A rule refuses and never creates, so `scflow/create_flow` writes the held items that its two ends need, since a flow links two held items that exist.

An [upgrade](../../../core/docs/spec/meta-model.md#model-upgrade) of a dataset that breaks a rule is refused with the list of the instances at fault. Until the [write limit](../../../core/docs/spec/meta-model.md#action) is enforced outside actions, a write command run outside an action is checked against the rules, but is not refused for being outside an action.

## Balance Of Held Items

*Feature.*

The [balance](flow-model.md#balance) is a diagnostic that reads the network and writes nothing. `@scfloworg/module-scflow-core` exports `balanceOf(network, options?)` and `hintFor(missing)`, pure functions, and the read action `scflow/inspect_balance` runs it on the dataset. A person's interface and an AI assistant call the same action, so they read the same result.

- **The function.** It takes the held items, the flows, the transformation lines, the conversions, the sources and the demands as plain records, and, in `options.holders`, an optional restriction to the held items of some holders. It returns the open held items, in a stable order.
- **Entry and exit.** A held item has an entry when one of these holds, and an exit when one of the mirror cases holds, as in the table of [Balance](flow-model.md#balance): a flow that reaches it, or that leaves it when the flow is bidirectional; a transformation line that produces it; a conversion whose target is it; a source. The mirror cases are a flow that leaves it, or that reaches it when bidirectional; a line that consumes it; a conversion whose origin is it; a demand.
- **No domain filter.** The balance counts each held item on its own, whatever the domain of its item.
- **The action.** `scflow/inspect_balance` is a read action (`kind: "read"`) that changes nothing. It takes an optional `scope` (the held items of its actors) or `holder`, an actor or a route, given by name as short as it stays unambiguous, and returns:
  - `balanced`: true when no held item is open;
  - `counts`: the number of held items, of open ones, of those without an entry and of those without an exit;
  - `open`: the open held items, each with its `id`, its holder and its item by `reference`, `missing`, a list of `entry` and `exit`, and a `hint` that says in words what would close it, such as "no flow, line or conversion reaches it: declare a source, or add the flow that brings it".
- **Existing datasets.** A dataset made before the schemas `source` and `demand` has none, so its balance lists every held item at the ends of the network. Nothing is refused and nothing is written.

## Missing Routes

*Feature.*

The [missing route](flow-model.md#missing-route) diagnostic reads the network and writes nothing. `@scfloworg/module-scflow-core` exports `flowsWithoutRoute(network)`, a pure function that takes the held items and the flows as plain records and returns, in the order of the flows, those with no route whose two ends are held by two different holders. The rules of a flow give a route to any flow with an end held by a route, so both holders are actors.

The read action `scflow/inspect_missing_routes` (`kind: "read"`) runs it on the dataset. It takes an optional `scope` or `actor`, which keeps the flows that leave or reach one of those actors, and returns `complete`, true when no flow is listed, and `flows`, each with its `id`, its `from` and its `to` by reference, and its `item`.

`planMissingRoutes(network, routeTypes)` is the pure function that says how to give a route to these flows. `scflow/preview_missing_routes` (`kind: "read"`) returns its plan and `scflow/create_missing_routes` applies it, in one step that one undo reverts. Both take `scope` or `actor` as above, and `route_types`, a route type per domain, such as `{physical: "Truck", information: "EDI"}`; a domain that is not given takes the only route type with that domain, if there is exactly one.

- A flow that existing routes serve takes one of them, the one with the fewest stops, then the first by name. The route is not modified.
- The other flows are grouped by pair of actors, whatever their direction, and by the domain of their item. Each group gets one route with two stops and no times, from the source to the destination of its first flow. It is bidirectional when one of its flows is bidirectional or goes the other way. It is named `<from> – <to> (<route type>)`, with a number added when the name is taken.
- A group whose domain has no route type is left as it is and listed.

The result has `routes`, the routes made or to make, each with its `name`, `route_type`, `domain`, `from`, `to`, `bidirectional` and `flows`, and its `id` once created; `reused`, each existing `route` with its `flows`; and `unresolved`, each with its `from`, `to`, `domain` and `flows`.

## Common Flow Domains And Flow Creation

*Feature.*

`@scfloworg/module-scflow-core` exports functions about flows and conversions, each taking `(mcl, locator, input)`: `getCommonFlowDomains`, `createFlow`, `createFlowBetween`, `createConversion` and `createConversionBetween`.

`getCommonFlowDomains` reads without writing and takes `{source, destination}`, two holders. It returns the [flow domains](flow-model.md#flow-domain) common to the two holders, the intersection of the `domains` of their types, the `type` of an actor or the `route_type` of a route. An interface uses it to refuse a drag and drop when the list is empty.

`createFlow` takes `{source, destination, item, source_name?, destination_name?, type?, route?, loading_stop?, unloading_stop?, description?, bidirectional?, tags?}`, creates one [flow](flow-model.md#flow) and returns it. `source` and `destination` are holders, and `item` is mandatory. When one of them is a route and `route` is absent, the flow takes that route. The flow leaves the held item of the source and reaches the held item of the destination, each found by its holder, the item and its name, which is `source_name` or `destination_name` and empty when absent. A held item that an end lacks is created, as `scflow/add_source` does, so a caller never creates a held item first. `bidirectional` is `false` when absent.

`createConversion` takes `{holder, from_item, to_item, from_name?, to_name?, description?, tags?}` and creates one [conversion](flow-model.md#conversion) between the held item of `from_item` at the holder and the held item of `to_item`, each found by the item and its name (`from_name` or `to_name`, empty when absent) and created when the holder lacks it; `createConversionBetween` takes `{from_held_item, to_held_item, description?, tags?}`, two held items that exist. Both throw when the two held items are the same one, an item turned into itself under one name, and the engine refuses a breach of the rules of a conversion.

`createFlowBetween` takes `{from_held_item, to_held_item, type?, route?, description?, bidirectional?, tags?}`, two held items that exist, and creates the flow between them: it is the form of a sheet, which names the held items and not the actors and the item. The action `scflow/create_flow` takes either form and never a mix of both.

The functions throw when a holder, an item or a route does not exist, and `createFlow` throws when the two held items are the same one, which is a transfer of an item at one holder under one name. The engine refuses a breach of a rule, per [Network Check](#network-check).

## Flow Redirection

*Feature.*

`scflow/update_flow` changes the ends of a flow, each given in one of two forms, not mixed in one call: `from_held_item` and `to_held_item`, held items that exist; or `source`, `source_name`, `destination` and `destination_name`. In the second form an end is changed when its holder or its name is given. Its holder is the current one when not given, and its name is empty when not given, so `destination_name` alone moves the flow to another stock of the same holder. A held item that the holder lacks is created, as `createFlow` does. The held item the flow leaves behind stays.

The item never changes: a held item of another item is refused. The [network rules](#network-rules) refuse an item outside the domains of a holder and twice the same held item. The flow keeps its id and everything else it has.

The [route](flow-model.md#route) follows the new ends:

- An end held by a route puts the flow on that route, as at creation.
- Otherwise the flow keeps its route when the route still serves it, per `route_serves_flow`: its two actors are stops, in an order it travels.
- Otherwise the flow leaves the route and is on none. No route is created.

A loading or unloading stop that is not a stop of the route at the new end is cleared, as is one that keeps the route from serving the flow. When the flow leaves a route, the result gives its id in `left_route`. The whole redirection is one action, so one undo step.

## Actor Creation

*Feature.*

`@scfloworg/module-scflow-core` exports `createActor(mcl, locator, {name, type, scope?, location?, description?})`, which creates one [actor](flow-model.md#actor) and returns it.

The actor takes the `scope` of the input when the input gives one, and none otherwise: a scope classifies an actor and is optional. The function throws when the type or the given scope does not exist.

The actor is at the [location](flow-model.md#location) of the input when the input gives one, and at none otherwise: a location has no default. The function throws when the given location does not exist.

The name of the new actor is unique among the actors of the dataset. A type names no scope, so changing a type changes no scope.
