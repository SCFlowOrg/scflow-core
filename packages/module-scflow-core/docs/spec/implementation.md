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

The code of the module is its bundle, `dist/module.js`, built by `buildModule` of [`@scfloworg/module`](../../../module/docs/module-packages.md) from `src/module.ts`. Its default export is `defineModule(manifest, { actions, skills })`, which gives the body of each action of `ACTIONS` under its name, the part of its id after the slash, so every declared action has its code, and the text of the file of each skill under its name. The package publishes `module.yaml` and `skills/` with its bundle, and exports the bundle and its declaration as `@scfloworg/module-scflow-core/module` (the convention of [`@scfloworg/module`](../../../module/docs/module-packages.md), Build the bundle), so a host that bundles its modules, such as a browser, imports the module and gives it to `modules.install` of its environment. A body takes the context of the action, which an environment gives (see [`@scfloworg/environment`](../../../environment/docs/environment.md)), and its parameters, and calls `run(params, context)` of the action. The package imports only types from `@scfloworg/core`: the bundle holds no copy of the engine, and the host gives the one instance. `modules.load` of `@scfloworg/module/host` loads the module from the folder of the package; a test builds the bundle, loads it and runs a body on a dataset, and the acceptance of phase B loads it in an environment beside a module with a facet. The module has no migration: version 2.0.0 renames `display_name` to `name` in every schema, declares `name_scope`, and removes the name of `flow` and `conversion`, names the instance of transport `route` (with `route_stop` and the `route` of a flow, formerly `mode`) and its category `route_type`, as the other types are named (formerly `mode_type`, then `mode`), adds `flow_type` and the optional `type` of a flow, an incompatible change for which no migration is written, since only samples exist and they are regenerated; version 1.1.0 adds rules and defaults, a compatible change refused only for a dataset that breaks a rule, version 1.2.0 adds the skill `scflow/image_to_model`, which changes no schema, and version 1.3.0 adds the transport of flows (a category, its instance with its stops, and the optional instance of a flow), a compatible change that every existing dataset satisfies, since no flow has one. A later minor version adds the schemas `source` and `demand` and the action `scflow/inspect_balance`, a compatible change that every existing dataset satisfies, since no held item has a source or a demand: its balance reports what lacks one. Version 3.0.0, published first as 3.0.0-next.0, moves containment from the parent of an actor to the scope, which becomes a tree with a global scope and interiors, and makes a flow link two held items: it removes the parent of an actor, the default scope of an actor type, the placement of a scope in a group, the owner, the source item and the target item of a conversion, and the source, the destination and the item of a flow, and adds `parent_scope`, `owner_actor`, `global_scope`, `from_held_item` and `to_held_item` of a flow and of a conversion, and the `name` of a held item. It is an incompatible change for which no migration is written, since only samples exist and they are regenerated.

A script of the package compiles the `scalar_types` and the `schemas` of the manifest to `src/schemas.generated.ts` before each build and each test run; the generated file is not versioned. The package exports the result as `SCHEMAS`. The tests of the schemas and of the actions run on a dataset of an environment that installs the module, as every caller does.

The manifest holds the scalar types `flow_domain`, `flow_direction`, `transformation_role`, `tag`, `latitude`, `longitude`, `country_code`, `un_locode` and `lead_time`, then the schemas in the order of section 3: `annotable`, `note`, `actor_type`, `item_type`, `flow_type`, `actor`, `flow`, `item`, `item_at_actor`, `transformation_type`, `transformation`, `transformation_line`, `conversion`, `source`, `demand`, `route_type`, `route`, `route_stop`, `scope_type`, `scope`, `location`, `document_note`.

## SCFLOW Model Contribution

*Implementation.*

`scflow-plugin`, a plugin of the `scflow-plugins` repository (see Repository Structure), installs the module `scflow:core` in its environment with `modules.install` at start-up, and a document embeds the module when it uses it.

## Type Libraries

*Implementation.*

A type library is a dataset holding `actor_type`, `item_type`, `flow_type` and `transformation_type` instances and no other data. SCFLOW provides one base library per [flow domain](flow-model.md#flow-domain), holding the types of [Domain Type Examples](flow-model.md#domain-type-examples); an industry vertical or a company provides its own library of the same shape. A network imports the libraries it uses through [Import](../../../core/docs/spec/meta-model.md#import): imported types are read-only in the network, and its actors and items reference them through their ordinary `type` relation. A library holds no scope: a scope belongs to the one dataset whose actors it holds, so an actor type names none.

## Network Rules

*Feature.*

A flow network satisfies these twenty-three rules. Each is declared on the schema named in the table, as a [rule](../../../core/docs/spec/meta-model.md#rules) of the module, in [the schemas](schemas.md):

| Rule | Statement | Declaration | Stated in |
| --- | --- | --- | --- |
| `held_item_domain` | An item at actor's item domain is among the actor's domains | `checks` of `item_at_actor` | [Item At Actor](flow-model.md#item-at-actor) |
| `held_item_unique` | An actor holds a given item at most once under a given name | `unique` of `item_at_actor` | [Item At Actor](flow-model.md#item-at-actor) |
| `flow_same_item` | The two held items of a flow carry the same item | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `flow_distinct_held_items` | The two held items of a flow are two | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `flow_stays_in_level` | The two actors of a flow are in the same level, or one of them owns an interior whose level is the level of the other | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `flow_unique` | Two flows never link the same two held items on the same route | `unique` of `flow` | [Flow](flow-model.md#flow) |
| `flow_item_type_domain` | The item of a flow with a flow type belongs to the domain of the type | `checks` of `flow` | [Flow](flow-model.md#flow) |
| `transformation_line_actor` | A transformation line's held item belongs to the transformation's actor | `checks` of `transformation_line` | [Transformation](flow-model.md#transformation) |
| `transformation_line_unique` | A transformation has at most one line for a given held item and role | `unique` of `transformation_line` | [Transformation](flow-model.md#transformation) |
| `conversion_same_actor` | The two held items of a conversion belong to the same actor | `checks` of `conversion` | [Conversion](flow-model.md#conversion) |
| `conversion_distinct_held_items` | The two held items of a conversion are two | `checks` of `conversion` | [Conversion](flow-model.md#conversion) |
| `conversion_unique` | Two held items have at most one conversion between them | `unique` of `conversion` | [Conversion](flow-model.md#conversion) |
| `conversion_item_domain` | The two items of a conversion have the same domain | `checks` of `conversion` | [Conversion](flow-model.md#conversion) |
| `route_stops_hold_flow_ends` | The source actor and the destination actor of a flow with a route are stops of that route | `checks` of `flow`, with `exists` | [Route](flow-model.md#route) |
| `route_item_domain` | The domain of the item of a flow with a route is the domain of the route type | `checks` of `flow` | [Route](flow-model.md#route) |
| `route_flow_type_domain` | The domain of the flow type of a flow with a route is the domain of the route type | `checks` of `flow` | [Route](flow-model.md#route) |
| `route_stop_sequence_unique` | Two stops of a route never share a sequence | `unique` of `route_stop` | [Route](flow-model.md#route) |
| `scope_one_container` | A scope is never both a lane of a scope and the interior of an actor | `checks` of `scope`, with `when` | [Scope](flow-model.md#scope) |
| `scope_has_container` | A scope other than the global scope is a lane of one scope or the interior of one actor | `checks` of `scope`, with `when` and `exists` | [Scope](flow-model.md#scope) |
| `lane_has_type` | A scope that is a lane of another scope has a type | `checks` of `scope`, with `when` | [Scope](flow-model.md#scope) |
| `container_has_no_type` | The interior of an actor and the global scope have no type | `checks` of `scope`, with `when` | [Scope](flow-model.md#scope) |
| `interior_unique` | An actor owns at most one interior | `unique` of `scope` | [Scope](flow-model.md#scope) |
| `container_acyclic` | The containers of a scope never lead back to it, through lanes or through the interiors of actors | acyclic through `parent_scope`, `owner_actor` and `scope` | [Scope](flow-model.md#scope) |

Each of these rules, except `container_acyclic`, declares a `message` that says in words what it requires, e.g. "the two held items of a flow must carry the same item" for `flow_same_item`. A refusal gives that message and names the instances at fault by their names or by what they link: for a flow, its two held items and its flow type, as in `the "scflow.flow" with from_held_item "Plant / Drug", to_held_item "System / Order" breaks the rule "flow_same_item": ...` (see [Rules](../../../core/docs/spec/meta-model.md#rules)).

The other constraints of the same kind, `on_delete: confirm` on the relations whose target cannot be deleted without consent, are stated on their property in [the schemas](schemas.md).

## Needs Of The Language

*Feature.*

The model asked four things of the language that the [meta-model](../../../core/docs/spec/meta-model.md) did not give. The language now gives each of them, designed from its own concerns, and the manifest uses them:

1. **A derived relation `level` of a scope**, `chain_root: parent_scope`: the scope at the root of the chain of `parent_scope` that leads to it, the scope itself when it has no `parent_scope`. It is read in paths of rules, as `from_held_item.actor.scope.level` in `flow_stays_in_level`, and in a `name_scope`.
2. **A `name_scope` entry that is a path of single-valued relations**, such as `scope.level.owner_actor` for an actor, instead of the name of one relation. The scope of an actor is then the owner of its level, and it is the dataset for the global level, since `owner_actor` is empty there. This is how the name of an actor is unique in its level, lanes included, and its qualified name follows the owners and never the lanes.
3. **An `acyclic` through several relations**, `follow: [parent_scope, owner_actor.scope]` for `container_acyclic`: following `parent_scope`, then the `owner_actor` of an interior, then the `scope` of that actor, and so on, never comes back to the scope.
4. **A `unique` that counts an empty relation as a value**, `empty_counts: [route]`, so that `flow_unique` covers a flow with no route.

A path of a rule crosses a relation to a scope or to an instance of a schema that extends it, such as the global scope behind the relation `scope`. A **virtual** relation, the inverse generated on the other side of a relation, is not followed in the middle of a path of a rule, so `flow_stays_in_level` reads the owner of an interior through the stored relations, `to_held_item.actor.scope.level.owner_actor` and not `to_held_item.actor.interior`.

What the model does **not** need:

- **The source actor, the destination actor and the item of a flow** are paths through the held items, `from_held_item.actor`, `to_held_item.actor` and `from_held_item.item`. A path crosses single-valued relations, so rules, filters and queries read them, and no derived relation is needed.
- **The `outgoing_flows` and `incoming_flows` of an actor** cannot be inverse relations, because an inverse crosses one relation and the flows of an actor are those of its held items. They are generated on `item_at_actor`, and the flows of an actor are read by a query on the path `from_held_item.actor` or `to_held_item.actor`. An action that lists them for an actor does it that way.

The global scope needs no new construct: a singleton schema `global_scope` extends `scope`, which the engine creates with the dataset (see [Actor Creation](#actor-creation)).

## Route Rules Checked By Actions

*Feature.*

The rule `route_serves_flow` of [Route](flow-model.md#route) compares the positions of two stops among the stops of a route. A [rule](../../../core/docs/spec/meta-model.md#rules) has no quantifier over instances, so it cannot be declared: the actions that can break it check it before they return, and throw an error that names `route_serves_flow`, the route and the flow, which rolls the whole action back. They are the actions that write the route of a flow (`scflow/create_flow`, `scflow/set_flow_route`, `scflow/create_route_from_flows`), the `bidirectional` flag of a flow or a route (`scflow/update_flow`, `scflow/update_route`) and the order of the stops (`scflow/update_route_stop`, `scflow/remove_route_stop`). Adding a stop keeps the order of the others, and deleting an actor deletes the flows of its held items with its stops, so neither breaks the rule. A write command run below the actions is not checked against it.

`route_leg_in_level` of [Route](flow-model.md#route) is checked the same way: the two actors of a leg are in the same level, or one of them owns an interior whose level is the level of the other. It compares two consecutive stops, which a rule on one instance cannot do, so the actions that write the stops of a route (`scflow/create_route_from_flows`, `scflow/add_route_stop`, `scflow/update_route_stop`, `scflow/remove_route_stop`) and the `actor` of a stop check it, and throw an error that names `route_leg_in_level`, the route and the two stops. Moving an actor to another scope can break it: `scflow/update_actor` checks the legs of the routes that stop at the actor.

A stop that is the end of no flow of its route, such as a transit hub or a truck depot where a round trip starts and ends, is a normal case: no rule applies to it, and `scflow/inspect_route` lists it among the `stops_without_flow` of the route.

## Lead Time Of A Flow

*Feature.*

`@scfloworg/module-scflow-core` exports `leadTimeOnRoute(stops, from, to, bidirectional)`, a pure function, and `addDurations(durations)`. The stops are the stops of one route, `{actor, lead_time?, reverse_lead_time?}` in the order of their `sequence`.

- The forward path starts at the first stop of `from` that some later stop of `to` follows, and ends at the first such stop of `to`. Its lead time is the sum of the `lead_time` of the stops after its start, up to and including its end.
- When there is no forward path and `bidirectional` is true, the backward path is the forward path of the stops taken in reverse order: it starts at the last stop of `from` that some earlier stop of `to` precedes, and ends at the nearest such stop of `to` before it. Its lead time is the sum of the `reverse_lead_time` of the stops after its end, up to and including its start, each defaulting to its `lead_time`.
- The function returns the path, its direction and its lead time, or `undefined` when there is no path. The lead time is `null` when a leg of the path has no lead time.

Durations are ISO 8601 durations, the pattern of the `duration` scalar type of `mcl:core`, which the scalar type [`lead_time`](schemas.md#lead_time) of a stop follows; an empty lead time is unknown. `addDurations` sums them component by component, years with years and hours with hours, so a sum needs no calendar: `P1D` plus `PT12H` is `P1DT12H`, and two `PT45M` make `PT90M`. The sum of no duration is `PT0S`.

The lead time of a flow is the result for its source and its destination on its route; a bidirectional flow also has the result for its destination and its source. `scflow/inspect_route` returns both for every flow of a route. A flow whose route serves it always has a path, per `route_serves_flow`.

## Network Check

*Feature.*

There is no separate check of a network: the engine enforces the [Network Rules](#network-rules). Every rule refuses at the end of any transaction, with no severity levels, and is re-evaluated when a path it reads changes, so changing the type of an actor or of an item is refused when an item it holds or carries no longer fits. A breach refuses the whole transaction with `rule_violation`, whose details give the name of the rule, the schema and the key of the instance.

A network is therefore valid after every transaction, and a change that goes through an invalid state is made in one transaction: in a batch, for example, an actor moves to the interior of another and the flow that links it to that actor is created together. A rule refuses and never creates, so `scflow/create_flow` writes the held items that its two ends need, since a flow links two held items that exist.

An [upgrade](../../../core/docs/spec/meta-model.md#model-upgrade) of a dataset that breaks a rule is refused with the list of the instances at fault. Until the [write limit](../../../core/docs/spec/meta-model.md#action) is enforced outside actions, a write command run outside an action is checked against the rules, but is not refused for being outside an action.

## Balance Of Held Items

*Feature.*

The [balance](flow-model.md#balance) is a diagnostic that reads the network and writes nothing. `@scfloworg/module-scflow-core` exports `balanceOf(network, options?)` and `hintFor(missing)`, pure functions, and the read action `scflow/inspect_balance` runs it on the dataset. A person's interface and an AI assistant call the same action, so they read the same result.

- **The function.** It takes the held items, the flows, the transformation lines, the conversions, the sources and the demands as plain records, and, in `options.actors`, an optional restriction to the held items of some actors. It returns the open held items, in a stable order.
- **Entry and exit.** A held item has an entry when one of these holds, and an exit when one of the mirror cases holds, as in the table of [Balance](flow-model.md#balance): a flow that reaches it, or that leaves it when the flow is bidirectional; a transformation line that produces it; a conversion whose target is it; a source. The mirror cases are a flow that leaves it, or that reaches it when bidirectional; a line that consumes it; a conversion whose origin is it; a demand. The held item of the owner of an interior is judged like any held item: the outer flow that reaches it is its entry, the inner flow that leaves it is its exit.
- **No domain filter.** The balance counts each held item on its own, whatever the domain of its item.
- **The action.** `scflow/inspect_balance` is a read action (`kind: "read"`) that changes nothing. It takes an optional `scope` or `actor`, given by name as short as it stays unambiguous, and returns:
  - `balanced`: true when no held item is open;
  - `counts`: the number of held items, of open ones, of those without an entry and of those without an exit;
  - `open`: the open held items, each with its `id`, its actor and its item by `reference`, `missing`, a list of `entry` and `exit`, and a `hint` that says in words what would close it, such as "no flow, line or conversion reaches it: declare a source, or add the flow that brings it".
- **Existing datasets.** A dataset made before the schemas `source` and `demand` has none, so its balance lists every held item at the ends of the network. Nothing is refused and nothing is written.

## Common Flow Domains And Flow Creation

*Feature.*

`@scfloworg/module-scflow-core` exports functions about flows and conversions, each taking `(mcl, locator, input)`: `getCommonFlowDomains`, `createFlow`, `createFlowBetween`, `createConversion` and `createConversionBetween`.

`getCommonFlowDomains` reads without writing and takes `{source, destination}`, two actors. It returns the [flow domains](flow-model.md#flow-domain) common to the two actors, the intersection of the `domains` of their types. An interface uses it to refuse a drag and drop when the list is empty.

`createFlow` takes `{source, destination, item, source_name?, destination_name?, type?, route?, description?, bidirectional?, tags?}`, creates one [flow](flow-model.md#flow) and returns it. `source` and `destination` are actors, as the actions keep speaking of actors, and `item` is mandatory. The flow leaves the held item of the source and reaches the held item of the destination, each found by its actor, the item and its name, which is `source_name` or `destination_name` and empty when absent. A held item that an end lacks is created, as `scflow/add_source` does, so a caller never creates a held item first. `bidirectional` is `false` when absent.

`createConversion` takes `{actor, from_item, to_item, from_name?, to_name?, description?, tags?}` and creates one [conversion](flow-model.md#conversion) between the held item of `from_item` at the actor and the held item of `to_item`, each found by the item and its name (`from_name` or `to_name`, empty when absent) and created when the actor lacks it; `createConversionBetween` takes `{from_held_item, to_held_item, description?, tags?}`, two held items that exist. Both throw when the two held items are the same one, an item turned into itself under one name, and the engine refuses a breach of the rules of a conversion.

`createFlowBetween` takes `{from_held_item, to_held_item, type?, route?, description?, bidirectional?, tags?}`, two held items that exist, and creates the flow between them: it is the form of a sheet, which names the held items and not the actors and the item. The action `scflow/create_flow` takes either form and never a mix of both.

The functions throw when an actor, an item or a route does not exist, and `createFlow` throws when the two held items are the same one, which is a transfer of an item at one actor under one name. The engine refuses a breach of a rule, per [Network Check](#network-check).

## Actor Creation

*Feature.*

`@scfloworg/module-scflow-core` exports `createActor(mcl, locator, {name, type, scope?, inside?, location?, description?})`, which creates one [actor](flow-model.md#actor) and returns it.

The actor takes the `scope` of the input when the input gives one, and the [global scope](flow-model.md#scope) otherwise: the `scope` of an actor is mandatory, and the global scope exists from the creation of the dataset. The function throws when the type or the given scope does not exist.

`inside` is the id of an actor, and puts the new actor in the [interior](flow-model.md#interior) of that actor, so that a plant and its lines are built without creating the interior first. The actor takes the interior the actor already has, and when it has none the function creates one, named `Interior`, and then the new actor. `scope` and `inside` are exclusive: giving both throws, and the message says to give one. The function throws when the actor given does not exist, and checks it and the type before it creates anything, so a refusal leaves no interior behind; the action `scflow/create_actor`, which takes the same `inside`, is atomic as a whole, so a later refusal, such as a name already used in the level, rolls the interior back too. The name of the new actor is unique among the actors of its level, as for any actor.

The actor is at the [location](flow-model.md#location) of the input when the input gives one, and at none otherwise: a location has no default. The function throws when the given location does not exist.

Creating an actor in a scope puts it in the level of that scope, and its name must be unique in that level, lanes included. The default is applied at creation and a type names no scope, so changing a type changes no scope.
