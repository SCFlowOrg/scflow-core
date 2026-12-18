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
    ACTOR {
        string id PK
        string name
        localized_markdown description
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
        flow_domain domain
    }
    ROUTE {
        string id PK
        string name
        localized_markdown description
        localized_string schedule
        boolean bidirectional
    }
    ROUTE_STOP {
        string id PK
        integer sequence
        lead_time lead_time
        lead_time reverse_lead_time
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
    ITEM_AT_ACTOR {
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
    SCOPE {
        string id PK
        localized_string name
        localized_markdown description
    }
    GLOBAL_SCOPE {
        string id PK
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
    SCOPE ||--o| GLOBAL_SCOPE : "extends"
    ACTOR_TYPE ||--o{ ACTOR : "type"
    ITEM_TYPE ||--o{ ITEM : "type"
    TRANSFORMATION_TYPE ||--o{ TRANSFORMATION : "type"
    FLOW_TYPE |o--o{ FLOW : "type (flows)"
    ITEM_AT_ACTOR ||--o{ FLOW : "from_held_item (outgoing_flows)"
    ITEM_AT_ACTOR ||--o{ FLOW : "to_held_item (incoming_flows)"
    ACTOR ||--o{ ITEM_AT_ACTOR : "owns (held_items)"
    ITEM ||--o{ ITEM_AT_ACTOR : "item"
    ACTOR ||--o{ TRANSFORMATION : "owns (transformations)"
    TRANSFORMATION ||--|{ TRANSFORMATION_LINE : "owns (lines)"
    ITEM_AT_ACTOR ||--o{ TRANSFORMATION_LINE : "held_item"
    ITEM_AT_ACTOR ||--o{ CONVERSION : "from_held_item"
    ITEM_AT_ACTOR ||--o{ CONVERSION : "to_held_item"
    ITEM_AT_ACTOR ||--o{ SOURCE : "owns (sources)"
    ITEM_AT_ACTOR ||--o{ DEMAND : "owns (demands)"
    SCOPE ||--o{ ACTOR : "scope (actors)"
    SCOPE |o--o{ SCOPE : "parent_scope (lanes)"
    ACTOR |o--o| SCOPE : "owner_actor (interior)"
    LOCATION |o--o{ ACTOR : "location (actors)"
    ROUTE_TYPE ||--o{ ROUTE : "route_type (routes)"
    ROUTE ||--o{ ROUTE_STOP : "owns (stops)"
    ACTOR ||--o{ ROUTE_STOP : "actor (route_stops)"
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

## lead_time

*Schema.*

```yaml
name: lead_time
extends: string
pattern: '^(P(?=.)((\d+Y)|(\d+M)|(\d+W)|(\d+D))*(T(?=.)((\d+H)|(\d+M)|(\d+(\.\d+)?S))*)?)?$'
```

A lead time of a [route](flow-model.md#route): an ISO 8601 duration, `PnYnMnWnDTnHnMnS` such as `P2D` or `PT4H30M`, the pattern of the `duration` scalar type of `mcl:core`, or the empty string when the lead time is unknown. An unset string is empty, so the empty string is allowed, as for `country_code`.

## Write actions

*Rule.*

Each schema names the business action that takes the place of a generated CRUD operation in its `crud` constraint (see Action in the [meta-model](../../../core/docs/spec/meta-model.md#action)). An operation that is not listed is generated. The schema `location` lists none. `annotable` is `abstract`, because every instance belongs to a concrete schema, so no action is generated for it.

| Schema | Create | Update | Delete |
| --- | --- | --- | --- |
| `note` | `scflow/add_note` | `scflow/update_note` | `scflow/remove_note` |
| `actor_type` | `scflow/create_actor_type` | generated | `scflow/delete_actor_type` |
| `item_type` | `scflow/create_item_type` | generated | `scflow/delete_item_type` |
| `flow_type` | `scflow/create_flow_type` | generated | `scflow/delete_flow_type` |
| `actor` | `scflow/create_actor` | `scflow/update_actor` | `scflow/delete_actor` |
| `flow` | `scflow/create_flow` | `scflow/update_flow` | `scflow/delete_flow` |
| `item` | `scflow/create_item` | `scflow/update_item` | `scflow/delete_item` |
| `item_at_actor` | `scflow/hold_item` | generated | `scflow/release_held_item` |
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
| `global_scope` | created with the dataset | generated | none |
| `document_note` | `scflow/add_document_note` | `scflow/update_document_note` | `scflow/remove_document_note` |

The generated create of a `source` or a `demand` takes the id of the `held_item`. `scflow/add_source` and `scflow/add_demand` take an actor and an item by name instead, hold the item when the actor does not hold it yet, and add the source or the demand, so a caller declares a boundary in one call. `scflow/create_flow` takes a source actor, a destination actor and an item, with `source_name` and `destination_name` for named held items, and holds what is missing at each end, as `scflow/add_source` does; it takes as well `from_held_item` and `to_held_item`, two held items that exist, which is how a sheet writes a flow, and the two forms are never mixed. The item of a flow is the item of its held items, so no action sets it. `scflow/create_scope` takes a `parent_scope` or an `owner_actor`, never both, and makes a lane of the global scope when it takes neither. `scflow/define_process` takes `consumed_names` and `produced_names`, aligned with `consumed_items` and `produced_items`, for the name of the held item of each line. `scflow/create_conversion` takes an actor, a source item and a target item, with `from_name` and `to_name` for named held items, and holds what is missing at the actor, as `scflow/create_flow` does; it takes as well `from_held_item` and `to_held_item`, two held items that exist, which is how a sheet writes a conversion, and the two forms are never mixed. The item and the actor of a conversion are the item and the actor of its held items, so no action sets them. The `route` of a `flow` is `updated_by` `scflow/set_flow_route`, which checks that the route serves the flow (see [Route Rules Checked By Actions](implementation.md#route-rules-checked-by-actions)). The actions of `route_stop` number the stops of a route from 1, with no gap. Deleting an actor deletes its stops and may leave a gap, which the next action on the stops of the route closes; a gap changes no order. The actions of `document_note` number the document notes from 1, with no gap.

## Deletion

*Rule.*

Each relation marked `on_delete: confirm` asks for the consent of the caller: a plain delete of its target is refused with `constraint_violation`, and a delete with `cascade: true` removes the referencing instance too, transitively (see [On Delete](../../../core/docs/spec/meta-model.md#on-delete)). A note and a transformation line go with their owner silently. The `location` of an `actor`, and the `type` and the `route` of a `flow` have no `on_delete`, so they are cleared when their target is deleted: deleting a route keeps its flows, which travel on no route afterwards, and deleting a flow type keeps its flows, which have no type afterwards. A flow type classifies flows, and a flow without one is valid. The stops of a route go with it silently, and the stops at an actor are confirmed with the actor. The sources and the demands of a held item are confirmed with it, like its transformation lines, and so are the flows that leave or reach it. The scope of an actor, the container of a scope (`parent_scope` and `owner_actor`) are confirmed too: deleting a scope or an actor that owns an interior asks for `cascade`, which deletes the lanes and the interior, the actors inside, and what hangs on them, transitively. The global scope is never deleted.

## Names

*Rule.*

An instance has a generated id that no interface shows; a person, a script or an assistant refers to it by its `name`. A schema opts in with the constraint `name_scope` of the [meta-model](../../../core/docs/spec/meta-model.md#names-and-references), which makes its `name` mandatory and unique among the instances that share a scope; [References by name](../../../core/docs/references.md) shows how to use it. The module `scflow:core` applies it as follows.

| Schema | Type of `name` | `name_scope` (the scope of an instance) |
| --- | --- | --- |
| `actor` | `string` | `[scope.level.owner_actor]`: the owner of the interior that is the level of the actor, else the dataset for the global level; lanes are not part of it |
| `transformation` | `string` | `[actor]`: the actor that executes it |
| `item`, `route`, `location` | `string` | `[]`: the dataset |
| `scope` | `localized_string` | `[parent_scope, owner_actor]`: the lane or the actor that contains it, else the dataset for the global scope |
| `actor_type`, `item_type`, `flow_type`, `route_type`, `scope_type`, `transformation_type` | `localized_string` | `[]`: the dataset |

- **A plain `string`** is the name of an instance that is the same for every stakeholder: an actor, an item, a route, a transformation, a location. It is also where a user puts a code, such as a site code or a SKU; what else there is to say goes in the description.
- **A `localized_string`** is the name of a vocabulary that a reader wants in their language: the types and the scopes. An action takes a plain string, which it stores in the source language of the dataset, or a map of language to text.
- **Descriptions** stay `localized_markdown`.
- **The same name may repeat** where the real world repeats it: two plants each have a `Line 1`, two actors each have an `Assembly`. The qualified name is `France / Lyon / Line 1`, where `France` and `Lyon` are actors that own interiors; a reference is its shortest unambiguous end, `Line 1` or `Lyon / Line 1`. A name cannot contain `/`. The lanes of a level are not in the qualified name of an actor, and an actor's name is unique in its whole level, lanes included: two lanes of one level never hold two actors of the same name.
- **A flow has no name.** Its two held items and its route identify it, through the `unique` group `flow_unique`. What else there is to say goes in its description. A group with an empty relation does not count, so the rule refuses a second flow between the same two held items on the same route only when the route is set; see [Needs Of The Language](implementation.md#needs-of-the-language).
- **A conversion has no name.** Its `from_held_item` and `to_held_item` identify it, through the `unique` group `conversion_unique`, and what else there is to say goes in its description.
- **A transformation has a name that its author writes**, with no default: two transformations of one type would otherwise share a name, and a localized text would flow into a name that is not localized.
- **A source and a demand have no name and no `unique` group**, because a held item may carry several of each. They are reached by id, and a tool that reads or writes the whole dataset finds one by its id.
- **`item_at_actor`, `route_stop`, `transformation_line` and `note`** have no `name_scope`. They are reached through their owner and the properties of their `unique` group, or by id. The optional `name` of an `item_at_actor` is one of these properties: it may be empty, and it is not a name in the sense of this section. A note has no `unique` group: its annotated entity and its content are what tell two notes apart.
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

Every schema of this section but [`document_note`](#document_note) extends `annotable`. `notes` is generated from the `annotated` relation of `note`, so any instance lists its [notes](flow-model.md#note). `tags` is declared here once, so any instance carries its [tags](#tag): an array, empty by default, whose entries are distinct. A schema keeps its own ownership: `actor` is a root and `transformation` is owned by its actor. Deleting an instance deletes its notes.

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

## actor

*Schema.*

```yaml
name: actor
extends: annotable
description: A place in the network where items are held, consumed, produced or queued
is_root:
name_scope: [scope.level.owner_actor]
properties:
  - name: name
    type: string
    min_length: 1
  - name: description
    type: localized_markdown
  - name: type
    type: actor_type
    on_delete: confirm
    mandatory:
    inverse_name: actors
    inverse_is_array:
  - name: scope
    type: scope
    on_delete: confirm
    mandatory:
    inverse_name: actors
    inverse_is_array:
  - name: location
    type: location
    inverse_name: actors
    inverse_is_array:
```

Per [Actor](flow-model.md#actor). Generated relations: `held_items` from `item_at_actor`, `transformations` from `transformation`, `interior` from `owner_actor` of `scope`, at most one. `location` is optional and can change; several actors can share one location, and the `location` schema declares no relation to actors. `scope` is mandatory and can change: an action that creates an actor with no scope gives it the global scope, per [Actor Creation](implementation.md#actor-creation), so the schema declares no default.

The `outgoing_flows` and `incoming_flows` of an actor are not relations: they are generated on `item_at_actor`, and the flows of an actor are those of its held items, read through the path `from_held_item.actor` or `to_held_item.actor` of `flow`. The `name_scope` of an actor is the owner of its level; see [Names](#names) and [Needs Of The Language](implementation.md#needs-of-the-language).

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
  - name: flow_stays_in_level
    message: the two actors of a flow must be in the same level, or one of them must own an interior that is the level of the other
    require:
      or:
        - from_held_item.actor.scope.level: { eq: "${this.to_held_item.actor.scope.level}" }
        - to_held_item.actor.scope.level.owner_actor: { eq: "${this.from_held_item.actor}" }
        - from_held_item.actor.scope.level.owner_actor: { eq: "${this.to_held_item.actor}" }
  - name: route_stops_hold_flow_ends
    message: the source actor and the destination actor of a flow on a route must both be stops of that route
    when: { route: { exists: true } }
    each: ["${this.from_held_item.actor}", "${this.to_held_item.actor}"]
    exists: { schema: route_stop, with: { route: "${this.route}", actor: "${each}" } }
  - name: route_item_domain
    message: the domain of the item must be the domain of the type of the route
    when: { route: { exists: true } }
    require: { from_held_item.item.type.domain: { eq: "${this.route.route_type.domain}" } }
  - name: flow_item_type_domain
    message: the domain of the item must be the domain of the flow type
    when: { type: { exists: true } }
    require: { from_held_item.item.type.domain: { eq: "${this.type.domain}" } }
  - name: route_flow_type_domain
    message: the domain of the flow type must be the domain of the type of the route
    when:
      and:
        - route: { exists: true }
        - type: { exists: true }
    require: { type.domain: { eq: "${this.route.route_type.domain}" } }
unique:
  - name: flow_unique
    message: no two flows may link the same two held items on the same route
    properties: [from_held_item, to_held_item, route]
properties:
  - name: description
    type: localized_markdown
  - name: from_held_item
    type: item_at_actor
    on_delete: confirm
    mandatory:
    inverse_name: outgoing_flows
    inverse_is_array:
  - name: to_held_item
    type: item_at_actor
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

Per [Flow](flow-model.md#flow). A flow has no name (see [Names](#names)); `flow_unique` identifies it, and being a rule of the network it is stated in [Network Rules](implementation.md#network-rules). The source actor, the destination actor and the item of a flow are derived and never stored: they are the paths `from_held_item.actor`, `to_held_item.actor` and `from_held_item.item`. A flow has no `item` property of its own. `route` is optional and is cleared when its route is deleted. The seven `checks` are the [network rules](implementation.md#network-rules) of a flow. `flow_stays_in_level` reads the relation `level` of a scope and the `owner_actor` of that level, see [Needs Of The Language](implementation.md#needs-of-the-language): an actor owns the interior that is the level of another actor when the `owner_actor` of that level is the actor, a path made of stored relations only.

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

Per [Item](flow-model.md#item). Generated relations: `held_at` from `item_at_actor`, `carried_on` from the `item` of `flow`.

## item_at_actor

*Schema.*

```yaml
name: item_at_actor
extends: annotable
description: An item held at an actor, under an optional name
checks:
  - name: held_item_domain
    message: the domain of the item must be among the domains of the type of the actor
    require: { item.type.domain: { in: "${this.actor.type.domains}" } }
unique:
  - name: held_item_unique
    message: an actor holds a given item once under a given name
    properties: [actor, item, name]
properties:
  - name: actor
    type: actor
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
    description: Tells apart the held items of one item at one actor, such as available stock and quarantine, or the held items of the owner of an interior. Empty by default.
```

Per [Item At Actor](flow-model.md#item-at-actor). Shared with an id key. `transformation_lines` is generated from `transformation_line`, `sources` from `source`, `demands` from `demand`, `outgoing_flows` and `incoming_flows` from the two relations of `flow`, and `outgoing_conversions` and `incoming_conversions` from the two relations of `conversion`. `checks` and `unique` state the [network rules](implementation.md#network-rules) `held_item_domain` and `held_item_unique`. `name` is a plain string, empty when unset, so an unnamed held item is the one of its actor and its item that `held_item_unique` allows. It is not a `name_scope`: it may be empty, and the held item is reached through its actor.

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
description: A transformation of consumed items into produced items at an actor
name_scope: [actor]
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
  - name: actor
    type: actor
    on_delete: confirm
    owner:
    inverse_name: transformations
    inverse_is_array:
```

Per [Transformation](flow-model.md#transformation). `lines` is generated from `transformation_line`. `type` is per [Typing](flow-model.md#typing). `name` is mandatory, plain text and has no default; it is unique among the transformations of one actor (see [Names](#names)).

## transformation_line

*Schema.*

```yaml
name: transformation_line
extends: annotable
description: One item consumed or produced by a transformation
checks:
  - name: transformation_line_actor
    message: the held item of a line must be held at the actor of the transformation
    require: { held_item.actor: { eq: "${this.transformation.actor}" } }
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
    type: item_at_actor
    on_delete: confirm
    mandatory:
    inverse_name: transformation_lines
    inverse_is_array:
```

Per [Transformation](flow-model.md#transformation). Shared with an id key. `held_item` references the item at actor of the transformation's own actor, per the rule `transformation_line_actor`, and `transformation_line_unique` gives a transformation at most one line for a held item and a role.

## conversion

*Schema.*

```yaml
name: conversion
extends: annotable
description: A conversion of one held item into another held item of the same actor
checks:
  - name: conversion_same_actor
    message: the two held items of a conversion must belong to the same actor
    require: { from_held_item.actor: { eq: "${this.to_held_item.actor}" } }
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
    type: item_at_actor
    on_delete: confirm
    mandatory:
    constant:
    inverse_name: outgoing_conversions
    inverse_is_array:
  - name: to_held_item
    type: item_at_actor
    on_delete: confirm
    mandatory:
    constant:
    inverse_name: incoming_conversions
    inverse_is_array:
```

Per [Conversion](flow-model.md#conversion). A conversion has no name (see [Names](#names)); `conversion_unique` identifies it. The actor of a conversion is the actor of its held items, `from_held_item.actor`, the item it consumes is `from_held_item.item` and the item it produces is `to_held_item.item`; none is stored, and a rule, a filter or a query reads them as a path. `conversion_same_actor` says the two held items are the held items of one actor, `conversion_distinct_held_items` that they are two, and `conversion_item_domain` that the two items have the same domain. A conversion has no owner among the instances: it is deleted with either of its held items.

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
    type: item_at_actor
    on_delete: confirm
    owner:
    inverse_name: sources
    inverse_is_array:
```

Per [Source](flow-model.md#source). A source has no name and no `unique` group (see [Names](#names)): a held item may carry several. `sources` is generated on `item_at_actor`. `held_item` is `confirm`, so releasing a held item that carries sources asks for `cascade`, which deletes them with it.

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
    type: item_at_actor
    on_delete: confirm
    owner:
    inverse_name: demands
    inverse_is_array:
```

Per [Demand](flow-model.md#demand). The same as a source, with `demands` generated on `item_at_actor`.

A module adds properties to a source or a demand with a [facet](../../../core/docs/spec/meta-model.md#facet) of `scflow.source` or `scflow.demand`. A facet holds one set of values per instance, which is why each source and each demand is an instance of its own.

## route_type

*Schema.*

```yaml
name: route_type
extends: annotable
description: A category of transport or exchange, such as road, sea, air, rail, EDI or payment, with the one flow domain it belongs to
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

Per [Route](flow-model.md#route) and [Typing](flow-model.md#typing). A route type is the category; a [route](#route) is the instance. `routes` is generated from `route`'s `route_type` relation.

## route

*Schema.*

```yaml
name: route
extends: annotable
description: How flows travel, an instance of a route type, such as a shuttle or a weekly round trip, serving ordered stops with a schedule and lead times
is_root:
name_scope: []
properties:
  - name: name
    type: string
    min_length: 1
  - name: description
    type: localized_markdown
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

Per [Route](flow-model.md#route). `schedule` is a free text, in one or more languages; a structured format may replace it later. `bidirectional` is `false` when the actions create a route without it. `stops` is generated from `route_stop`'s `route` relation, and `flows` from `flow`'s `route` relation. A later schema may reference other actors from a route, such as carriers; nothing here forbids it.

## route_stop

*Schema.*

```yaml
name: route_stop
extends: annotable
description: One ordered stop of a route at an actor, with the lead time from the previous stop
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
  - name: lead_time
    type: lead_time
  - name: reverse_lead_time
    type: lead_time
```

Per [Route](flow-model.md#route). Shared with an id key. A stop is owned by its route and deleted with it. `sequence` orders the stops of a route, from 1; two stops of a route never share it (`route_stop_sequence_unique`). An actor may be the actor of several stops of one route. `lead_time` is the [lead time](#lead_time) of the leg from the previous stop to this one, empty when unknown, and is ignored on the first stop. `reverse_lead_time` is the duration of the same leg travelled backwards, from this stop to the previous one, on a bidirectional route; it equals `lead_time` when empty.

## scope_type

*Schema.*

```yaml
name: scope_type
extends: annotable
description: A type of scope, what a lane means such as a region, a market, a subsidiary or a partner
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
description: A node of the tree that structures the network, a lane of another scope or the interior of an actor
is_root:
name_scope: [parent_scope, owner_actor]
checks:
  # A scope with a lane container has no interior container; the scope with none is the global scope.
  - name: scope_one_container
    message: a scope must be a lane of one scope or the interior of one actor
    when: { parent_scope: { exists: true } }
    require: { owner_actor: { exists: false } }
  - name: scope_has_container
    message: a scope other than the global scope must be a lane of one scope or the interior of one actor
    when:
      and:
        - parent_scope: { exists: false }
        - owner_actor: { exists: false }
    exists: { schema: global_scope, with: { id: "${this.id}" } }
  # Only a lane has a type.
  - name: lane_has_type
    message: a scope that is a lane of another scope must have a type
    when: { parent_scope: { exists: true } }
    require: { type: { exists: true } }
  - name: container_has_no_type
    message: only a lane of another scope has a type, not the interior of an actor and not the global scope
    when: { parent_scope: { exists: false } }
    require: { type: { exists: false } }
unique:
  - name: interior_unique
    message: an actor owns at most one interior
    properties: [owner_actor]
acyclic:
  - name: container_acyclic
    message: a scope cannot be inside itself, through lanes or through the interiors of actors
    follow: [parent_scope, owner_actor.scope]
properties:
  - name: name
    type: localized_string
    min_length: 1
  - name: description
    type: localized_markdown
  - name: parent_scope
    type: scope
    on_delete: confirm
    inverse_name: lanes
    inverse_is_array:
  - name: owner_actor
    type: actor
    on_delete: confirm
    inverse_name: interior
  - name: type
    type: scope_type
    on_delete: confirm
    inverse_name: scopes
    inverse_is_array:
  - name: level
    type: scope
    chain_root: parent_scope
```

Per [Scope](flow-model.md#scope). `actors` is generated from `actor`'s `scope` relation, `lanes` from `parent_scope`, and `interior` on `actor` from `owner_actor`. A scope has no owner among the instances: it is in the dataset, never in a type library. A scope has exactly one container, which two rules say: `scope_one_container` refuses a scope that is a lane and an interior at once, and `scope_has_container` refuses a scope with neither unless it is the global scope. The filter language has no test of the schema of an instance, so the exemption is a `exists` of a `global_scope` that has the scope's id; so the model has twenty-three rules. The `type` of a scope is optional in the schema, because only a lane has one: `lane_has_type` refuses a lane with no type, and `container_has_no_type` refuses a type on the interior of an actor and on the global scope. `scopes` is generated from the `type` relation of `scope`, which is confirmed like the type of an actor: deleting a scope type that scopes use asks for `cascade`. A scope has a derived relation `level`: the scope at the root of the chain of `parent_scope` that leads to it, which is the global scope or an interior, and the scope itself for these. `container_acyclic` says that following `parent_scope`, `owner_actor` and the `scope` of that actor never comes back to the scope; the language features it uses are listed in [Needs Of The Language](implementation.md#needs-of-the-language).

## global_scope

*Schema.*

```yaml
name: global_scope
extends: scope
description: The root of the tree of scopes, the one scope with no container
singleton:
properties:
  - name: name
    type: localized_string
    min_length: 1
    default_value: { en: Global }
```

Per [Scope](flow-model.md#scope). The engine creates the one instance of this singleton with the dataset, from its default values, so the global scope exists from the first transaction and is the one scope with neither `parent_scope` nor `owner_actor`; its `name` defaults to `Global`, a localized default being a mapping. A singleton has no create and no delete action, so the global scope is never deleted. It extends `scope`, so an actor or a lane references it through the ordinary `scope` and `parent_scope` relations, and its qualified name is the root of the chain of names, `Global / Sourcing` for a lane of it, which a reference shortens to `Sourcing`.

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
