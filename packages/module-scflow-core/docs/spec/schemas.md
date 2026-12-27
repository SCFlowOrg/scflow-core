# The schemas

## Flow Model ER Diagram

*Figure.*

```mermaid
erDiagram
    ANNOTABLE {
        string id PK
        tag_array tags
    }
    NOTE {
        string id PK
        localized_markdown content
    }
    ACTOR_TYPE {
        string id PK
        localized_string name
        localized_markdown description
        flow_domain_array domains
    }
    ITEM_TYPE {
        string id PK
        localized_string name
        localized_markdown description
        flow_domain domain
    }
    TRANSFORMATION_TYPE {
        string id PK
        localized_string name
        localized_markdown description
    }
    HOLDER {
        string id PK
        string name
        localized_markdown description
    }
    ACTOR {
        string id PK
    }
    FLOW {
        string id PK
        localized_markdown description
        boolean bidirectional
    }
    FLOW_TYPE {
        string id PK
        localized_string name
        localized_markdown description
        flow_domain domain
        flow_direction direction
    }
    ROUTE_TYPE {
        string id PK
        localized_string name
        localized_markdown description
        flow_domain_array domains
    }
    ROUTE {
        string id PK
        localized_string schedule
        boolean bidirectional
    }
    ROUTE_STOP {
        string id PK
        integer sequence
        stop_time time
        stop_time reverse_time
    }
    ITEM {
        string id PK
        string name
        localized_markdown description
    }
    TRANSFORMATION {
        string id PK
        string name
        localized_markdown description
    }
    TRANSFORMATION_LINE {
        string id PK
        transformation_role role
    }
    HELD_ITEM {
        string id PK
        string name
    }
    CONVERSION {
        string id PK
        localized_markdown description
    }
    SOURCE {
        string id PK
        localized_markdown description
    }
    DEMAND {
        string id PK
        localized_markdown description
    }
    SCOPE_TYPE {
        string id PK
        localized_string name
        localized_markdown description
    }
    SCOPE {
        string id PK
        localized_string name
        localized_markdown description
    }
    LOCATION {
        string id PK
        string name
        localized_markdown description
        latitude latitude
        longitude longitude
        string address
        string postal_code
        string city
        country_code country_code
        un_locode un_locode
        string timezone
    }

    DOCUMENT_NOTE {
        string id PK
        localized_string title
        localized_markdown content
        integer position
    }

    ANNOTABLE ||--o{ NOTE : "owns (notes)"
    ACTOR_TYPE ||--o{ ACTOR : "type"
    ITEM_TYPE ||--o{ ITEM : "type"
    TRANSFORMATION_TYPE ||--o{ TRANSFORMATION : "type"
    FLOW_TYPE |o--o{ FLOW : "type (flows)"
    HELD_ITEM ||--o{ FLOW : "from_held_item (outgoing_flows)"
    HELD_ITEM ||--o{ FLOW : "to_held_item (incoming_flows)"
    HOLDER ||--o| ACTOR : "extended by"
    HOLDER ||--o| ROUTE : "extended by"
    HOLDER ||--o{ HELD_ITEM : "owns (held_items)"
    ITEM ||--o{ HELD_ITEM : "item"
    HOLDER ||--o{ TRANSFORMATION : "owns (transformations)"
    TRANSFORMATION ||--|{ TRANSFORMATION_LINE : "owns (lines)"
    HELD_ITEM ||--o{ TRANSFORMATION_LINE : "held_item"
    HELD_ITEM ||--o{ CONVERSION : "from_held_item"
    HELD_ITEM ||--o{ CONVERSION : "to_held_item"
    HELD_ITEM ||--o{ SOURCE : "owns (sources)"
    HELD_ITEM ||--o{ DEMAND : "owns (demands)"
    SCOPE |o--o{ ACTOR : "scope (actors)"
    SCOPE_TYPE ||--o{ SCOPE : "type (scopes)"
    LOCATION |o--o{ ACTOR : "location (actors)"
    ROUTE_TYPE ||--o{ ROUTE : "route_type (routes)"
    ROUTE ||--o{ ROUTE_STOP : "owns (stops)"
    ACTOR ||--o{ ROUTE_STOP : "actor (route_stops)"
    ROUTE_STOP |o--o{ FLOW : "loading_stop (loaded_flows)"
    ROUTE_STOP |o--o{ FLOW : "unloading_stop (unloaded_flows)"
    ROUTE |o--o{ FLOW : "route (flows)"
```

Every entity of the diagram except `DOCUMENT_NOTE` extends `ANNOTABLE`, so it owns its notes and carries its tags.

## flow_domain

*Schema.*

```yaml
name: flow_domain
extends: string
enum: [physical, information, financial, service]
```

The values of a [Flow Domain](flow-model.md#flow-domain), used by `actor_type`, `item_type`, `flow_type` and `route_type`.

## flow_direction

*Schema.*

```yaml
name: flow_direction
extends: string
enum: [forward, same-level, reverse]
```

The direction of the flows of a [flow type](#flow_type), per [Typing](flow-model.md#typing): `forward` along the main stream, `same-level` between peers, `reverse` for reverse logistics.

## transformation_role

*Schema.*

```yaml
name: transformation_role
extends: string
enum: [consumed, produced]
```

The role of a `transformation_line` in its [Transformation](flow-model.md#transformation): the item is consumed or produced.

## tag

*Schema.*

```yaml
name: tag
extends: string
```

A free-form label that every entity of the flow model carries in its `tags`, declared once on [annotable](#annotable). A tag has no constraint: any string is valid, and the model does not restrict the values. The entries of a `tags` array are distinct: a `create` or an `update` that holds the same tag twice is refused with `constraint_violation`. Tags are compared as written, so `North` and `north` are two tags.

## latitude

*Schema.*

```yaml
name: latitude
extends: number
minimum: -90
maximum: 90
```

The latitude of a [location](flow-model.md#location), in decimal degrees. A value of 0 with a longitude of 0 means that the coordinates are unset, per [Location](flow-model.md#location).

## longitude

*Schema.*

```yaml
name: longitude
extends: number
minimum: -180
maximum: 180
```

The longitude of a [location](flow-model.md#location), in decimal degrees. A value of 0 with a latitude of 0 means that the coordinates are unset, per [Location](flow-model.md#location).

## country_code

*Schema.*

```yaml
name: country_code
extends: string
pattern: ^([A-Z]{2})?$
```

Two uppercase letters, such as `FR`, `DE`, `US` or `CN`, or the empty text when the country is unset: the engine gives an omitted text the empty value, which the pattern must accept. The model checks the format, not that the code is assigned.

## un_locode

*Schema.*

```yaml
name: un_locode
extends: string
pattern: ^([A-Z]{2}[A-Z2-9]{3})?$
```

The country code followed by three characters, such as `FRLEH` for Le Havre or `NLRTM` for Rotterdam, or the empty text when the code is unset. The model checks the format, not that the code exists.

## stop_time

*Schema.*

```yaml
name: stop_time
extends: string
pattern: '^(P(?=.)((\d+W)|(\d+D))*(T(?=.)((\d+H)|(\d+M)|(\d+(\.\d+)?S))*)?)?$'
```

The time of a stop of a [route](flow-model.md#route), counted from a departure: an ISO 8601 duration without years nor months, `PnWnDTnHnMnS` such as `P1DT4H`, or the empty string when the time is unknown. A year or a month has no fixed length, so two times could not be subtracted. An unset string is empty, so the empty string is allowed, as for `country_code`.

## Write actions

*Rule.*

Each schema names the business action that takes the place of a generated CRUD operation in its `crud` constraint (see Action in the [meta-model](../../../core/docs/spec/meta-model.md#action)). An operation that is not listed is generated. The schema `location` lists none. `annotable` and `holder` are `abstract`, because every instance belongs to a concrete schema, so no action is generated for them.

| Schema | Create | Update | Delete |
| --- | --- | --- | --- |
| `note` | `scflow/add_note` | `scflow/update_note` | `scflow/remove_note` |
| `actor_type` | `scflow/create_actor_type` | generated | `scflow/delete_actor_type` |
| `item_type` | `scflow/create_item_type` | generated | `scflow/delete_item_type` |
| `flow_type` | `scflow/create_flow_type` | generated | `scflow/delete_flow_type` |
| `actor` | `scflow/create_actor` | `scflow/update_actor` | `scflow/delete_actor` |
| `flow` | `scflow/create_flow` | `scflow/update_flow` | `scflow/delete_flow` |
| `item` | `scflow/create_item` | `scflow/update_item` | `scflow/delete_item` |
| `held_item` | `scflow/hold_item` | generated | `scflow/release_held_item` |
| `transformation_type` | `scflow/create_transformation_type` | generated | `scflow/delete_transformation_type` |
| `transformation` | `scflow/create_transformation` | generated | `scflow/delete_transformation` |
| `transformation_line` | `scflow/connect_transformation_line` | generated | generated |
| `conversion` | `scflow/create_conversion` | `scflow/update_conversion` | `scflow/delete_conversion` |
| `source` | generated | generated | `scflow/remove_source` |
| `demand` | generated | generated | `scflow/remove_demand` |
| `route_type` | `scflow/create_route_type` | generated | `scflow/delete_route_type` |
| `route` | `scflow/create_route` | `scflow/update_route` | `scflow/delete_route` |
| `route_stop` | `scflow/add_route_stop` | `scflow/update_route_stop` | `scflow/remove_route_stop` |
| `scope_type` | `scflow/create_scope_type` | generated | `scflow/delete_scope_type` |
| `scope` | `scflow/create_scope` | `scflow/update_scope` | `scflow/delete_scope` |
| `document_note` | `scflow/add_document_note` | `scflow/update_document_note` | `scflow/remove_document_note` |

The generated create of a `source` or a `demand` takes the id of the `held_item`. `scflow/add_source` and `scflow/add_demand` take a holder and an item by name instead, hold the item when the holder does not hold it yet, and add the source or the demand, so a caller declares a boundary in one call. `scflow/create_flow` takes a source holder, a destination holder and an item, with `source_name` and `destination_name` for named held items, and holds what is missing at each end, as `scflow/add_source` does; it takes as well `from_held_item` and `to_held_item`, two held items that exist, which is how a sheet writes a flow, and the two forms are never mixed. The item of a flow is the item of its held items, so no action sets it. The `transformation_type` of `scflow/define_process` may name a type that does not exist: the action creates it, with that name in the source language, in the same step, and returns it as `created_type`; a type has no other required property. An id that designates no type, and a name that designates several, are refused. `scflow/define_process` takes `consumed_names` and `produced_names`, aligned with `consumed_items` and `produced_items`, for the name of the held item of each line. `scflow/create_conversion` takes a holder, a source item and a target item, with `from_name` and `to_name` for named held items, and holds what is missing at the holder, as `scflow/create_flow` does; it takes as well `from_held_item` and `to_held_item`, two held items that exist, which is how a sheet writes a conversion, and the two forms are never mixed. The item and the holder of a conversion are the item and the holder of its held items, so no action sets them. The `route` of a `flow` is `updated_by` `scflow/set_flow_route`, which checks that the route serves the flow (see [Route Rules Checked By Actions](implementation.md#route-rules-checked-by-actions)). The actions of `route_stop` number the stops of a route from 1, with no gap. When an end of a new flow is held by a route, `scflow/create_flow` gives the flow that route. Deleting an actor deletes its stops and may leave a gap, which the next action on the stops of the route closes; a gap changes no order. The actions of `document_note` number the document notes from 1, with no gap.

## Deletion

*Rule.*

Each relation marked `on_delete: confirm` asks for the consent of the caller: a plain delete of its target is refused with `constraint_violation`, and a delete with `cascade: true` removes the referencing instance too, transitively (see [On Delete](../../../core/docs/spec/meta-model.md#on-delete)). A note and a transformation line go with their owner silently. The `location` and the `scope` of an `actor`, and the `type` and the `route` of a `flow` have no `on_delete`, so they are cleared when their target is deleted: deleting a route keeps its flows, which travel on no route afterwards, and deleting a flow type keeps its flows, which have no type afterwards. A flow type classifies flows and a scope classifies actors, so a flow without a type and an actor without a scope are valid. The stops of a route go with it silently, and the stops at an actor are confirmed with the actor. The held items and the transformations of a holder are confirmed with it, so deleting a route that holds some asks for `cascade`, which deletes the flows of its held items and keeps the flows it only transports. The sources and the demands of a held item are confirmed with it, like its transformation lines, and so are the flows that leave or reach it.

## Names

*Rule.*

An instance has a generated id that no interface shows; a person, a script or an assistant refers to it by its `name`. A schema opts in with the constraint `name_scope` of the [meta-model](../../../core/docs/spec/meta-model.md#names-and-references), which makes its `name` mandatory and unique among the instances that share a scope; [References by name](../../../core/docs/references.md) shows how to use it. The module `scflow:core` applies it as follows.

| Schema | Type of `name` | `name_scope` (the scope of an instance) |
| --- | --- | --- |
| `holder`, so `actor` and `route` together | `string` | `[]`: the dataset |
| `item`, `location` | `string` | `[]`: the dataset |
| `transformation` | `string` | `[holder]`: the actor or the route that executes it |
| `scope`, `actor_type`, `item_type`, `flow_type`, `route_type`, `scope_type`, `transformation_type` | `localized_string` | `[]`: the dataset |

- **A plain `string`** is the name of an instance that is the same for every stakeholder: an actor, an item, a route, a transformation, a location. It is also where a user puts a code, such as a site code or a SKU; what else there is to say goes in the description.
- **A `localized_string`** is the name of a vocabulary that a reader wants in their language: the types and the scopes. An action takes a plain string, which it stores in the source language of the dataset, or a map of language to text.
- **Descriptions** stay `localized_markdown`.
- **The same name may repeat** where the real world repeats it: two actors each have an `Assembly` transformation. Its qualified name is `Lyon / Assembly`, and a reference is its shortest unambiguous end, `Assembly` or `Lyon / Assembly`. A name cannot contain `/`. Two holders never have the same name, so an actor and a route do not either, nor two scopes.
- **A flow has no name.** Its two held items and its route identify it, through the `unique` group `flow_unique`. What else there is to say goes in its description. A group with an empty relation does not count, so the rule refuses a second flow between the same two held items on the same route only when the route is set; see [Needs Of The Language](implementation.md#needs-of-the-language).
- **A conversion has no name.** Its `from_held_item` and `to_held_item` identify it, through the `unique` group `conversion_unique`, and what else there is to say goes in its description.
- **A transformation has a name that its author writes**, with no default: two transformations of one type would otherwise share a name, and a localized text would flow into a name that is not localized.
- **A source and a demand have no name and no `unique` group**, because a held item may carry several of each. They are reached by id, and a tool that reads or writes the whole dataset finds one by its id.
- **`held_item`, `route_stop`, `transformation_line` and `note`** have no `name_scope`. They are reached through their owner and the properties of their `unique` group, or by id. The optional `name` of a `held_item` is one of these properties: it may be empty, and it is not a name in the sense of this section. A note has no `unique` group: its annotated entity and its content are what tell two notes apart.
- **A document note has a `title`, not a `name`.** Two document notes may share a title, and a document note is reached by its id.
- **A schema without a name is identified by its `unique` group**: `flow_unique`, `conversion_unique`, `held_item_unique`, `transformation_line_unique`, `route_stop_sequence_unique` and `document_note_position_unique`. A tool that reads or writes the whole dataset, such as a spreadsheet, finds an instance of these schemas by the values of that group.
- **`shared_by_name`** is used by no schema of this module: it is reserved to the meta-model.

## annotable

*Schema.*

```yaml
name: annotable
description: The base schema of every entity that carries notes and tags
is_root:
properties:
  - name: tags
    type: tag
    is_array:
    is_unique:
```

Every schema of this section but [`document_note`](#document_note) extends `annotable`. `notes` is generated from the `annotated` relation of `note`, so any instance lists its [notes](flow-model.md#note). `tags` is declared here once, so any instance carries its [tags](#tag): an array, empty by default, whose entries are distinct. A schema keeps its own ownership: `actor` is a root and `transformation` is owned by its holder. Deleting an instance deletes its notes.

## note

*Schema.*

```yaml
name: note
description: A free-form annotation of one entity, written in one or more languages
properties:
  - name: annotated
    type: annotable
    owner:
    inverse_name: notes
    inverse_is_array:
  - name: content
    type: localized_markdown
    min_length: 1
```

Per [Note](flow-model.md#note). Shared with an id key. The owner of a note is the annotated instance, whatever its schema.

## actor_type

*Schema.*

```yaml
name: actor_type
extends: annotable
description: A type of actor, with the flow domains it belongs to
is_root:
has_description:
name_scope: []
properties:
  - name: name
    type: localized_string
    min_length: 1
  - name: description
    type: localized_markdown
  - name: domains
    type: flow_domain
    is_set:
    min_length: 1
```

Per [Typing](flow-model.md#typing). `domains` is a set of `flow_domain`: its values are distinct and their order carries no meaning. An actor type names no scope, because a scope belongs to one dataset. `actors` is generated from `actor`'s `type` relation.

## item_type

*Schema.*

```yaml
name: item_type
extends: annotable
description: A type of item, with the one flow domain it belongs to
is_root:
has_description:
name_scope: []
properties:
  - name: name
    type: localized_string
    min_length: 1
  - name: description
    type: localized_markdown
  - name: domain
    type: flow_domain
```

Per [Typing](flow-model.md#typing). `items` is generated from `item`'s `type` relation.

## flow_type

*Schema.*

```yaml
name: flow_type
extends: annotable
description: A type of flow, with the one flow domain it belongs to and the direction of its flows
is_root:
has_description:
name_scope: []
properties:
  - name: name
    type: localized_string
    min_length: 1
  - name: description
    type: localized_markdown
  - name: domain
    type: flow_domain
  - name: direction
    type: flow_direction
    description: "forward (default): along the main stream, from suppliers to customers. same-level: flows between peers, such as an overflow warehouse or a subcontractor. reverse: against the main stream, as reverse logistics (returns, recalls, disposal, empty packaging) and as a request, an order or a forecast going upstream to ask for a delivery, while the delivery itself stays forward. Independent of the bidirectional flag of a flow."
    default_value: forward
```

Per [Typing](flow-model.md#typing). `flows` is generated from `flow`'s `type` relation, which is cleared when the type is deleted (see [Deletion](#deletion)). `direction` says what the flows of the type mean for the shape of the network; it is independent of `flow.bidirectional`, and no rule relates them.

## holder

*Schema.*

```yaml
name: holder
extends: annotable
description: What holds items and transforms them, an actor or a route
abstract:
is_root:
name_scope: []
properties:
  - name: name
    type: string
    min_length: 1
  - name: description
    type: localized_markdown
```

Per [Holder](flow-model.md#holder). `actor` and `route` extend it, so they share one [name scope](#names); each repeats `name_scope: []`, which says it is referred to by name. Generated relations: `held_items` from `held_item`, `transformations` from `transformation`. A holder declares no type: an actor has a `type` and a route a `route_type`, which the rules read through a `holder` relation (see [Rules](../../../core/docs/spec/meta-model.md#rules)).

## actor

*Schema.*

```yaml
name: actor
extends: holder
description: A place in the network where items are held, consumed, produced or queued
is_root:
name_scope: []
properties:
  - name: type
    type: actor_type
    on_delete: confirm
    mandatory:
    inverse_name: actors
    inverse_is_array:
  - name: scope
    type: scope
    inverse_name: actors
    inverse_is_array:
  - name: location
    type: location
    inverse_name: actors
    inverse_is_array:
```

Per [Actor](flow-model.md#actor). Its `name`, its `description` and its relations `held_items` and `transformations` come from [holder](#holder). `location` is optional and can change; several actors can share one location, and the `location` schema declares no relation to actors. `scope` is optional and can change: it classifies the actor, and is cleared when its scope is deleted (see [Deletion](#deletion)).

The `outgoing_flows` and `incoming_flows` of an actor are not relations: they are generated on `held_item`, and the flows of an actor are those of its held items, read through the path `from_held_item.holder` or `to_held_item.holder` of `flow`. The name of an actor is unique among the holders; see [Names](#names).

## flow

*Schema.*

```yaml
name: flow
extends: annotable
description: A connection moving an item from one held item to another
is_root:
checks:
  - name: flow_same_item
    message: the two held items of a flow must carry the same item
    require: { from_held_item.item: { eq: "${this.to_held_item.item}" } }
  - name: flow_distinct_held_items
    message: a flow must link two different held items
    require: { from_held_item: { ne: "${this.to_held_item}" } }
  - name: flow_route_source
    message: a flow that leaves a route travels on that route and reaches an actor
    when: { from_held_item.holder.route_type: { exists: true } }
    require:
      and:
        - route: { eq: "${this.from_held_item.holder}" }
        - to_held_item.holder.type: { exists: true }
  - name: flow_route_destination
    message: a flow that reaches a route travels on that route and leaves an actor
    when: { to_held_item.holder.route_type: { exists: true } }
    require:
      and:
        - route: { eq: "${this.to_held_item.holder}" }
        - from_held_item.holder.type: { exists: true }
  - name: route_stops_hold_flow_source
    message: the actor that a flow on a route leaves must be a stop of that route
    when:
      and:
        - route: { exists: true }
        - from_held_item.holder.type: { exists: true }
    exists: { schema: route_stop, with: { route: "${this.route}", actor: "${this.from_held_item.holder}" } }
  - name: route_stops_hold_flow_destination
    message: the actor that a flow on a route reaches must be a stop of that route
    when:
      and:
        - route: { exists: true }
        - to_held_item.holder.type: { exists: true }
    exists: { schema: route_stop, with: { route: "${this.route}", actor: "${this.to_held_item.holder}" } }
  - name: flow_loading_stop
    message: the loading stop of a flow must be a stop of its route, at the actor the flow leaves
    when: { loading_stop: { exists: true } }
    require:
      and:
        - loading_stop.route: { eq: "${this.route}" }
        - loading_stop.actor: { eq: "${this.from_held_item.holder}" }
  - name: flow_unloading_stop
    message: the unloading stop of a flow must be a stop of its route, at the actor the flow reaches
    when: { unloading_stop: { exists: true } }
    require:
      and:
        - unloading_stop.route: { eq: "${this.route}" }
        - unloading_stop.actor: { eq: "${this.to_held_item.holder}" }
  - name: route_item_domain
    message: the domain of the item must be among the domains of the type of the route
    when: { route: { exists: true } }
    require: { from_held_item.item.type.domain: { in: "${this.route.route_type.domains}" } }
  - name: flow_item_type_domain
    message: the domain of the item must be the domain of the flow type
    when: { type: { exists: true } }
    require: { from_held_item.item.type.domain: { eq: "${this.type.domain}" } }
  - name: route_flow_type_domain
    message: the domain of the flow type must be among the domains of the type of the route
    when:
      and:
        - route: { exists: true }
        - type: { exists: true }
    require: { type.domain: { in: "${this.route.route_type.domains}" } }
unique:
  - name: flow_unique
    message: no two flows may link the same two held items on the same route
    properties: [from_held_item, to_held_item, route]
properties:
  - name: description
    type: localized_markdown
  - name: from_held_item
    type: held_item
    on_delete: confirm
    mandatory:
    inverse_name: outgoing_flows
    inverse_is_array:
  - name: to_held_item
    type: held_item
    on_delete: confirm
    mandatory:
    inverse_name: incoming_flows
    inverse_is_array:
  - name: type
    type: flow_type
    inverse_name: flows
    inverse_is_array:
  - name: bidirectional
    type: boolean
  - name: route
    type: route
    updated_by: scflow/set_flow_route
    inverse_name: flows
    inverse_is_array:
```

Per [Flow](flow-model.md#flow). A flow has no name (see [Names](#names)); `flow_unique` identifies it, and being a rule of the network it is stated in [Network Rules](implementation.md#network-rules). The source, the destination and the item of a flow are derived and never stored: they are the paths `from_held_item.holder`, `to_held_item.holder` and `from_held_item.item`. A flow has no `item` property of its own. `route` is optional and is cleared when its route is deleted. The nine `checks` are the [network rules](implementation.md#network-rules) of a flow.

## item

*Schema.*

```yaml
name: item
extends: annotable
description: A family of things the network moves and holds
is_root:
name_scope: []
properties:
  - name: name
    type: string
    min_length: 1
  - name: description
    type: localized_markdown
  - name: type
    type: item_type
    on_delete: confirm
    mandatory:
    inverse_name: items
    inverse_is_array:
```

Per [Item](flow-model.md#item). Generated relations: `held_at` from `held_item`.

## held_item

*Schema.*

```yaml
name: held_item
extends: annotable
description: An item held by an actor or a route, under an optional name
checks:
  - name: held_item_domain
    message: the domain of the item must be among the domains of the type of the holder
    require:
      or:
        - item.type.domain: { in: "${this.holder.type.domains}" }
        - item.type.domain: { in: "${this.holder.route_type.domains}" }
unique:
  - name: held_item_unique
    message: a holder holds a given item once under a given name
    properties: [holder, item, name]
properties:
  - name: holder
    type: holder
    on_delete: confirm
    owner:
    inverse_name: held_items
    inverse_is_array:
  - name: item
    type: item
    on_delete: confirm
    mandatory:
    constant:
    inverse_name: held_at
    inverse_is_array:
  - name: name
    type: string
    description: Tells apart the held items of one item at one holder, such as available stock and quarantine. Empty by default.
```

Per [Held Item](flow-model.md#held-item). Shared with an id key. `transformation_lines` is generated from `transformation_line`, `sources` from `source`, `demands` from `demand`, `outgoing_flows` and `incoming_flows` from the two relations of `flow`, and `outgoing_conversions` and `incoming_conversions` from the two relations of `conversion`. `checks` and `unique` state the [network rules](implementation.md#network-rules) `held_item_domain` and `held_item_unique`; a holder is an actor or a route, so one of the two branches of `held_item_domain` reads nothing. `name` is a plain string, empty when unset, so an unnamed held item is the one of its holder and its item that `held_item_unique` allows. It is not a `name_scope`: it may be empty, and the held item is reached through its holder.

## transformation_type

*Schema.*

```yaml
name: transformation_type
extends: annotable
description: A type of transformation
is_root:
has_description:
name_scope: []
properties:
  - name: name
    type: localized_string
    min_length: 1
  - name: description
    type: localized_markdown
```

Per [Typing](flow-model.md#typing). It has no domain: the domain of the items a transformation consumes or produces comes from the items themselves. `transformations` is generated from `transformation`'s `type` relation.

## transformation

*Schema.*

```yaml
name: transformation
extends: annotable
description: A transformation of consumed items into produced items by an actor or a route
name_scope: [holder]
properties:
  - name: name
    type: string
    min_length: 1
  - name: description
    type: localized_markdown
  - name: type
    type: transformation_type
    on_delete: confirm
    mandatory:
    constant:
    inverse_name: transformations
    inverse_is_array:
  - name: holder
    type: holder
    on_delete: confirm
    owner:
    inverse_name: transformations
    inverse_is_array:
```

Per [Transformation](flow-model.md#transformation). `lines` is generated from `transformation_line`. `type` is per [Typing](flow-model.md#typing). `name` is mandatory, plain text and has no default; it is unique among the transformations of one holder (see [Names](#names)).

## transformation_line

*Schema.*

```yaml
name: transformation_line
extends: annotable
description: One item consumed or produced by a transformation
checks:
  - name: transformation_line_holder
    message: the held item of a line must be held by the holder of the transformation, or, for a route, by an actor of one of its stops
    when: { held_item.holder: { ne: "${this.transformation.holder}" } }
    exists: { schema: route_stop, with: { route: "${this.transformation.holder}", actor: "${this.held_item.holder}" } }
unique:
  - name: transformation_line_unique
    message: a transformation has one line for a given held item and role
    properties: [transformation, held_item, role]
properties:
  - name: transformation
    type: transformation
    owner:
    inverse_name: lines
    inverse_is_array:
  - name: role
    type: transformation_role
  - name: held_item
    type: held_item
    on_delete: confirm
    mandatory:
    inverse_name: transformation_lines
    inverse_is_array:
```

Per [Transformation](flow-model.md#transformation). Shared with an id key. `held_item` references a held item of the transformation's holder or, for a transformation of a route, of an actor of its stops, per the rule `transformation_line_holder`: a line whose held item another holder holds needs a stop of the transformation's route at that holder, and no stop names an actor as its route. Removing the stop that a line depends on is refused. And `transformation_line_unique` gives a transformation at most one line for a held item and a role.

## conversion

*Schema.*

```yaml
name: conversion
extends: annotable
description: A conversion of one held item into another held item of the same holder
checks:
  - name: conversion_same_holder
    message: the two held items of a conversion must belong to the same holder
    require: { from_held_item.holder: { eq: "${this.to_held_item.holder}" } }
  - name: conversion_distinct_held_items
    message: a conversion must link two different held items
    require: { from_held_item: { ne: "${this.to_held_item}" } }
  - name: conversion_item_domain
    message: the two items of a conversion must be in the same domain
    require: { from_held_item.item.type.domain: { eq: "${this.to_held_item.item.type.domain}" } }
unique:
  - name: conversion_unique
    message: two held items have at most one conversion between them
    properties: [from_held_item, to_held_item]
properties:
  - name: description
    type: localized_markdown
  - name: from_held_item
    type: held_item
    on_delete: confirm
    mandatory:
    constant:
    inverse_name: outgoing_conversions
    inverse_is_array:
  - name: to_held_item
    type: held_item
    on_delete: confirm
    mandatory:
    constant:
    inverse_name: incoming_conversions
    inverse_is_array:
```

Per [Conversion](flow-model.md#conversion). A conversion has no name (see [Names](#names)); `conversion_unique` identifies it. The holder of a conversion is the holder of its held items, `from_held_item.holder`, the item it consumes is `from_held_item.item` and the item it produces is `to_held_item.item`; none is stored, and a rule, a filter or a query reads them as a path. `conversion_same_holder` says the two held items are the held items of one holder, `conversion_distinct_held_items` that they are two, and `conversion_item_domain` that the two items have the same domain. A conversion has no owner among the instances: it is deleted with either of its held items.

## source

*Schema.*

```yaml
name: source
extends: annotable
description: A place where a held item enters the network from outside it
properties:
  - name: description
    type: localized_markdown
  - name: held_item
    type: held_item
    on_delete: confirm
    owner:
    inverse_name: sources
    inverse_is_array:
```

Per [Source](flow-model.md#source). A source has no name and no `unique` group (see [Names](#names)): a held item may carry several. `sources` is generated on `held_item`. `held_item` is `confirm`, so releasing a held item that carries sources asks for `cascade`, which deletes them with it.

## demand

*Schema.*

```yaml
name: demand
extends: annotable
description: A place where a held item leaves the network to outside it
properties:
  - name: description
    type: localized_markdown
  - name: held_item
    type: held_item
    on_delete: confirm
    owner:
    inverse_name: demands
    inverse_is_array:
```

Per [Demand](flow-model.md#demand). The same as a source, with `demands` generated on `held_item`.

A module adds properties to a source or a demand with a [facet](../../../core/docs/spec/meta-model.md#facet) of `scflow.source` or `scflow.demand`. A facet holds one set of values per instance, which is why each source and each demand is an instance of its own.

## route_type

*Schema.*

```yaml
name: route_type
extends: annotable
description: A category of transport or exchange, such as road, sea, air, rail, EDI or payment, with the flow domains it belongs to
is_root:
has_description:
name_scope: []
properties:
  - name: name
    type: localized_string
    min_length: 1
  - name: description
    type: localized_markdown
  - name: domains
    type: flow_domain
    is_set:
    min_length: 1
```

Per [Route](flow-model.md#route) and [Typing](flow-model.md#typing). A route type is the category; a [route](#route) is the instance. `routes` is generated from `route`'s `route_type` relation.

## route

*Schema.*

```yaml
name: route
extends: holder
description: How flows travel, an instance of a route type, such as a shuttle or a weekly round trip, serving ordered stops at scheduled times
is_root:
name_scope: []
properties:
  - name: route_type
    type: route_type
    on_delete: confirm
    mandatory:
    inverse_name: routes
    inverse_is_array:
  - name: schedule
    type: localized_string
  - name: bidirectional
    type: boolean
```

Per [Route](flow-model.md#route). Its `name`, its `description` and its relations `held_items` and `transformations` come from [holder](#holder). `schedule` is a free text, in one or more languages; a structured format may replace it later. `bidirectional` is `false` when the actions create a route without it. `stops` is generated from `route_stop`'s `route` relation, and `flows` from `flow`'s `route` relation. A later schema may reference other actors from a route, such as carriers; nothing here forbids it.

## route_stop

*Schema.*

```yaml
name: route_stop
extends: annotable
description: One ordered stop of a route at an actor, with its time from the departure of the route
unique:
  - name: route_stop_sequence_unique
    message: two stops of a route cannot share a sequence
    properties: [route, sequence]
properties:
  - name: route
    type: route
    owner:
    inverse_name: stops
    inverse_is_array:
  - name: actor
    type: actor
    on_delete: confirm
    mandatory:
    inverse_name: route_stops
    inverse_is_array:
  - name: sequence
    type: integer
  - name: time
    type: stop_time
  - name: reverse_time
    type: stop_time
```

Per [Route](flow-model.md#route). Shared with an id key. A stop is owned by its route and deleted with it. `sequence` orders the stops of a route, from 1; two stops of a route never share it (`route_stop_sequence_unique`). An actor may be the actor of several stops of one route. `time` is the [time](#stop_time) of the arrival at the stop, counted from the departure of the route, empty when unknown. `reverse_time` is the time of the arrival on the return trip of a bidirectional route, counted from the departure at the last stop; see [Route](flow-model.md#route). `loaded_flows` and `unloaded_flows` are generated from the `loading_stop` and `unloading_stop` of `flow`.

## scope_type

*Schema.*

```yaml
name: scope_type
extends: annotable
description: A type of scope, what a scope stands for such as a region, a market, a subsidiary or a partner
is_root:
has_description:
name_scope: []
properties:
  - name: name
    type: localized_string
    min_length: 1
  - name: description
    type: localized_markdown
```

Per [Scope](flow-model.md#scope) and [Typing](flow-model.md#typing). A scope type has no flow domain. `scopes` is generated from `scope`'s `type` relation.

## scope

*Schema.*

```yaml
name: scope
extends: annotable
description: A classification of actors, such as sourcing, production or a region
is_root:
name_scope: []
properties:
  - name: name
    type: localized_string
    min_length: 1
  - name: description
    type: localized_markdown
  - name: type
    type: scope_type
    on_delete: confirm
    mandatory:
    inverse_name: scopes
    inverse_is_array:
```

Per [Scope](flow-model.md#scope). `actors` is generated from `actor`'s `scope` relation. A scope has no owner among the instances: it is in the dataset, never in a type library. `scopes` is generated from the `type` relation of `scope`, which is confirmed like the type of an actor: deleting a scope type that scopes use asks for `cascade`.

## location

*Schema.*

```yaml
name: location
extends: annotable
description: A geographic place or site where actors operate
is_root:
name_scope: []
properties:
  - name: name
    type: string
    min_length: 1
  - name: description
    type: localized_markdown
  - name: latitude
    type: latitude
  - name: longitude
    type: longitude
  - name: address
    type: string
  - name: postal_code
    type: string
  - name: city
    type: string
  - name: country_code
    type: country_code
  - name: un_locode
    type: un_locode
  - name: timezone
    type: string
```

Per [Location](flow-model.md#location). Every property but `name` is optional: an unset number is 0 and an unset text is empty, so both coordinates at 0 mean no coordinates. A location has no owner, so a type library holds locations beside its types. `actors` is generated from `actor`'s `location` relation. `timezone` holds an IANA name; the model does not check it.

## document_note

*Schema.*

```yaml
name: document_note
description: A titled text about the document as a whole, written in one or more languages
is_root:
unique:
  - name: document_note_position_unique
    message: two document notes cannot share a position
    properties: [position]
properties:
  - name: title
    type: localized_string
    min_length: 1
  - name: content
    type: localized_markdown
    min_length: 1
  - name: position
    type: integer
```

Per [Document Note](document-notes.md#document-note). Shared with an id key. A document note is a root: the dataset owns it. It does not extend `annotable`. `position` orders the document notes, from 1; two of them never share it (`document_note_position_unique`).
