# The flow model

## Flow Network

*Concept.*

A **flow network** describes a supply chain through four entities: [items](#item) move between [actors](#actor) on [flows](#flow), and [transformations](#transformation) at an actor turn the items it consumes into the items it produces. An actor holds items, each held item being an [item at actor](#item-at-actor); a flow carries an item from one held item to another.

The same entities describe every [flow domain](#flow-domain) — a plant shipping products, an ERP system sending orders, a bank transferring payments, a service provider delivering interventions — so one network holds all four domains and the links between them, per [All Flow Domains](why-modelling-flows.md#all-flow-domains).

Every actor, flow and item has a [type](#typing) that gives it its business meaning. [Scopes](#scope) form a tree that structures the network: every actor is in one scope, and a scope is either a lane of a larger scope, which has a type, or the interior of an actor.

A dataset describes one flow network: its actors, flows, items, transformations and scopes are instances of the dataset, and no instance stands for the network itself.

## Flow Domain

*Definition.*

A **flow domain** is the nature of what a flow network moves. It takes one of four values:

| Domain | What moves | What is held |
| --- | --- | --- |
| `physical` | Products, materials | Inventory |
| `information` | Messages, orders, invoices, data | Waiting queues |
| `financial` | Money, value | Cash, assets, liabilities, working capital |
| `service` | Service units | Work in progress, backlog |

The domain of an item is the domain of its type, and is exactly one. A [flow](#flow) declares no domain of its own: its domain is that of the item it carries, which its flow type, when it has one, agrees with. An actor's domains are the domains of its type, one or more: a plant is physical and information, a service provider is service and physical. The domain rules on [items at actors](#item-at-actor) and [flows](#flow) are stated with each of them.

## Actor

*Definition.*

An **actor** is a place in the network where items are held, consumed, produced or queued: a customer, a supplier, a plant, a production line, a warehouse, an ERP system, a planner, a bank, a service provider.

- Its `actor_type` is mandatory, can change, and gives its [domains](#flow-domain), one or more.
- It has a name, unique in its [level](#scope): two plants each have a line called `Line 1`, and `Lyon / Line 1` refers to one of them. Its qualified name follows the actors that own the interiors above it, and never the lanes. See [Names](schemas.md#names).
- It owns its [items at actor](#item-at-actor) — the items it holds — and its [transformations](#transformation).
- It is in exactly one [scope](#scope), through its mandatory `scope` relation. An actor created with no scope is in the global scope, per [Actor Creation](implementation.md#actor-creation).
- It can own one [interior](#scope), the scope that holds its inner actors: the lines of a plant. The interior is the detail of the actor in the same dataset, per [Hierarchical Networks](why-modelling-flows.md#hierarchical-networks).
- It can be at one [location](#location), through its optional `location` relation, which can change. Several actors can share a location.

## Flow

*Definition.*

A **flow** connects two held items, an [item at actor](#item-at-actor) that it leaves and one that it reaches, and moves, transmits or delivers the item from the first to the second: a transportation lane, a communication link, a money wire, a service provision.

- `from_held_item` and `to_held_item` are mandatory; the item moves from the first to the second.
- Its **source actor**, its **destination actor** and its **item** are derived and never stored: the actor and the item of `from_held_item` for the source side, and the actor of `to_held_item` for the destination. They are read through the paths `from_held_item.actor`, `to_held_item.actor` and `from_held_item.item`. Where this specification says the source, the destination or the item of a flow, it means these.
- The two held items carry **the same item** (`flow_same_item`) and are **two** (`flow_distinct_held_items`): a flow does not loop on one held item. They may belong to the same actor, which models a transfer between two stocks of one item, such as available stock and quarantine, told apart by the [name](#item-at-actor) of the held item.
- A flow always has an item, so the structure makes true what rules used to state: the ends of a flow hold its item, and the item's domain is among the domains of both actors, since each held item satisfies `held_item_domain`.
- A flow stays in its level: its two actors are in the same [level](#scope), or one of them owns an interior whose level is the level of the other (`flow_stays_in_level`). A flow between an actor and an actor of its interior ends at the held item of the owner, where the two levels meet (see [Interior](#interior)).
- Its [flow type](#typing) is optional and can change. Deleting a flow type keeps its flows, with no type. It says what the flow means, such as a delivery, a return or a disposal, which its item cannot say: one item moves in flows of opposite meaning, a drug delivered and then returned.
- The item belongs to the domain of the flow type (`flow_item_type_domain`), which is therefore among the domains of both actors.
- Its `bidirectional` flag is a boolean, `false` by default. When `true`, the item may move in both directions; when `false`, only from `from_held_item` to `to_held_item`.
- It has no name. Its two held items and its route identify it (`flow_unique`): two flows that share them are refused, and what else there is to say goes in its description; see [Names](schemas.md#names).
- Its `route` is optional: a flow travels on at most one [route](#route), which says how it travels. A flow keeps its two actors on a route: on a round trip they say where the item is loaded and unloaded.

## Route

*Definition.*

A **route** says **how** flows travel, where a [flow](#flow) says **what** moves: a shuttle between two plants, a weekly round trip of a truck, an EDI link, a payment term. A **route type** is the category of transport or exchange: road, sea, air, rail, EDI, payment. A **route** is an instance that serves ordered stops with a schedule and lead times, and it has exactly one route type. A route type is named like the other [types](#typing), `route_type` as `actor_type` and `item_type`.

- Its `route_type` is mandatory and gives its [domain](#flow-domain), exactly one, as an `item_type` does: a route carries one domain.
- It has a name, a description and a `schedule`, a free text in one or more languages such as "every Monday" or "daily at 6:00". The format of a structured schedule is left open.
- It owns its ordered **stops**. A stop is an [actor](#actor), a `sequence` and the `lead_time` from the previous stop, an ISO 8601 duration such as `P2D`, unknown when empty. A point-to-point route has two stops; a round trip has more, and an actor may appear at several stops, so a round trip that returns to its start repeats it last (A, B, C, A). A stop may be the end of no flow, such as a transit hub, or a truck depot where a round trip starts and ends. Two consecutive stops make a **leg**.
- Its `bidirectional` flag, `false` by default, says that its stops are served in both orders, such as a shuttle between two plants. Each leg then has a lead time in each direction: the reverse lead time of a stop, from it back to the previous stop, equals its lead time unless given.
- A flow with a route has its source actor and its destination actor among the stops of the route (`route_stops_hold_flow_ends`).
- Two consecutive stops, a leg, follow the constraint of the ends of a flow: their actors are in the same [level](#scope), or one of them owns an interior whose level is the level of the other (`route_leg_in_level`). A route compares the positions of two stops, so this is checked by the actions, per [Route Rules Checked By Actions](implementation.md#route-rules-checked-by-actions).
- The domain of the item of a flow with a route is the domain of the route type (`route_item_domain`).
- The domain of the flow type of a flow with a route is the domain of the route type (`route_flow_type_domain`).
- The route **serves** the flow (`route_serves_flow`): a stop of the source comes before a stop of the destination, unless the route is bidirectional. A [bidirectional](#flow) flow is served in both directions: the route is bidirectional, or its stops also hold a stop of the destination before a stop of the source, as a round trip A, B, A does.
- A flow never gets a route implicitly: creating a flow creates no route. A route is created on its own, or from given flows that share their source and destination.

The **lead time of a flow** on its route is derived, never stored: the sum of the lead times of the legs from a stop of its source to a stop of its destination, along the first such path in the order of the stops. On a bidirectional route, when no stop of the destination follows a stop of the source, the path runs backwards through the reverse lead times. A bidirectional flow has a lead time in each direction. It is unknown when a leg of the path has no lead time. See [Lead Time Of A Flow](implementation.md#lead-time-of-a-flow).

## Item

*Definition.*

An **item** is what the network moves and holds: a product, a material, a message, an order, an invoice, a currency, a service unit.

At [scoping granularity](why-modelling-flows.md#scoping-granularity), an item is a family — a product family, a message type, a service offering — and not an individual reference such as a SKU.

- Its `item_type` is mandatory, can change, and gives its [domain](#flow-domain), exactly one.
- It is defined once in the network and referenced by every [item at actor](#item-at-actor), [flow](#flow) and [transformation](#transformation) that involves it.

## Typing

*Concept.*

Every [actor](#actor), [item](#item) and [transformation](#transformation) has a type, instance of `actor_type`, `item_type` or `transformation_type` respectively, a [route](#route) has a `route_type`, instance of `route_type`, a [scope](#scope) that is a lane has a `type`, instance of `scope_type`, and a [flow](#flow) may have a `type`, instance of `flow_type`. The type of an actor, an item or a transformation, the route type of a route and the type of a lane is mandatory; the type of a flow is optional. Each can change.

A type, like a route type, is data: an instance with a name and a description, each in one or more languages, the description written for human and AI readers, per [Natural Language Capture](why-modelling-flows.md#natural-language-capture), and its [domains](#flow-domain) — exactly one for `item_type`, `route_type` and `flow_type`, one or more for `actor_type`, none for `transformation_type` and `scope_type`. Adding a type adds an instance and leaves the model unchanged, which is what [Typed Vocabulary](why-modelling-flows.md#typed-vocabulary) requires. A transformation has no domain: the domain of each item it consumes or produces comes from that item.

A flow type also has a **direction**, which says how its flows run relative to the main stream of the network, so that a tool can tell them apart and lay them out:

| Direction | Meaning |
| --- | --- |
| `forward` (default) | Flows along the main stream, from suppliers to customers, such as a delivery |
| `same-level` | Flows between peers, such as with an overflow warehouse or a subcontractor |
| `reverse` | Against the main stream: reverse logistics (returns, recalls, disposal, empty packaging), and a request, an order or a forecast going upstream to ask for a delivery |

The direction says what the flows of a type mean. A delivery is `forward`, and the information flow that asks the supplier for it, a request, an order or a forecast, is `reverse`, because it goes upstream. It is independent of the `bidirectional` flag of a [flow](#flow), which says whether the item may move both ways between its two ends, and no rule relates them.

An actor type names no scope: a scope belongs to one dataset, and a type library shares its types between datasets.

Types are grouped in libraries, which hold types only. SCFLOW provides a base library for each domain; an industry vertical or a company provides its own library, which a network uses through CORE's `import`.

## Item At Actor

*Definition.*

An **item at actor** states that an [actor](#actor) holds an [item](#item): an inventory of products, a queue of orders, a cash balance, a backlog of service work.

- It is owned by its actor, and references its item.
- An actor may hold the same item several times. A held item has an optional `name`, empty by default, and an actor holds a given item at most once under a given name (`held_item_unique`): a held item with no name is the single one of its item. The name tells apart two stocks of one item, such as available stock and quarantine, or the held items of the owner of an interior. It is not a [name scope](schemas.md#names): it may be empty, and a held item is reached through its actor.
- It is the end of a [flow](#flow): a flow leaves one held item and reaches another. It owns its [sources](#source) and its [demands](#demand), which state where the item enters or leaves the network, per [Balance](#balance).
- The item's domain is among the actor's domains.
- An item held by an actor cannot be deleted: the relation to the item is mandatory, so its deletion is restricted.

## Transformation

*Definition.*

A **transformation** states that an [actor](#actor) consumes items to produce other items: components assembled into a finished product, raw material processed into an intermediate, spare parts and technician hours turned into a maintenance intervention. It is the bill of materials (BOM) of the actor, generalized to every [domain](#flow-domain). It is an entity of the network in its own right, named like actors and flows.

- It is owned by its actor, where it takes place.
- It has a name that its author writes, with no default, unique among the transformations of its actor; see [Names](schemas.md#names).
- Its `transformation_type` is mandatory and set at creation, like the type of an actor or an item, per [Typing](#typing); it carries no domain.
- Its lines list the consumed items and the produced items.
- Each line references the [item at actor](#item-at-actor) it consumes or produces, held by the transformation's own actor. A transformation has at most one line for a given held item and role, per the rule `transformation_line_unique`.
- Consumed and produced items can belong to different domains, as long as each is among the actor's domains — which is how a service built on products is described, per [All Flow Domains](why-modelling-flows.md#all-flow-domains).

Transformations are what link the flows reaching an actor to the flows leaving it.

## Conversion

*Definition.*

A **conversion** states that an [actor](#actor) turns one [item](#item) it holds into another it holds: a raw material into a part, a part into a finished product, a request into a quote. It is a shortcut for a [transformation](#transformation) of one line consumed and one line produced, which spares its details, and is flow-like: it goes from a held item to a held item as a flow goes from a held item to a held item.

- It links two [held items](#item-at-actor): `from_held_item`, the one it consumes, and `to_held_item`, the one it produces. Both are mandatory and set at creation, and neither changes afterwards. Its actor, its source item and its target item are derived, never stored: `from_held_item.actor`, `from_held_item.item` and `to_held_item.item`.
- The two held items belong to the same actor, where the conversion takes place (`conversion_same_actor`), and they are two (`conversion_distinct_held_items`): a conversion may turn an item into itself under another name, such as available stock into quarantine.
- The domain of the source item and the domain of the target item are identical (`conversion_item_domain`).
- It has no name: its two held items identify it, and there is at most one conversion between two held items (`conversion_unique`). It has an optional description, written in one or more languages; see [Names](schemas.md#names).

A held item referenced by a conversion cannot be released: the relation to the held item is mandatory, so its deletion is restricted, as for a flow.

## Source

*Definition.*

A **source** states that an [item at actor](#item-at-actor) enters the network at its actor, from outside it, with no flow, transformation or conversion behind it: what a supplier delivers, the empty packaging that a customer ends up with, the raw material that a mine extracts.

- It is owned by one item at actor, through its `held_item` relation, which is mandatory.
- A held item may carry several sources, none by default. Each is an instance of its own, with an optional description, so that a module adds properties to each one with a [facet](../../../core/docs/spec/meta-model.md#facet).
- It has no name: it is reached by its id.
- It is the entry of a held item at the boundary of the network, per [Balance](#balance). It changes no rule of the network: a held item with a source may also receive flows.

## Demand

*Definition.*

A **demand** states that an [item at actor](#item-at-actor) leaves the network at its actor, to outside it, with no flow, transformation or conversion after it: what a customer consumes, scrap that is thrown away, an invoice that is archived.

- It is owned by one item at actor, through its `held_item` relation, which is mandatory.
- A held item may carry several demands, none by default, as it may carry several [sources](#source). Each has an optional description and takes the facets of a module.
- It has no name: it is reached by its id.
- It is the exit of a held item at the boundary of the network, per [Balance](#balance).

A source and a demand belong to a held item, not to an actor, so one actor may be the demand of a product and the source of its empty packaging: a customer holds both items, and the packaging then leaves by a flow to the actor that recycles it.

## Balance

*Rule.*

A held item needs an **entry** and an **exit**. A network where an item enters or leaves an actor with no reason is valid, but it does not make sense: a plant that receives four inputs and ships a finished product, with nothing between them, is not closed.

| | Entry | Exit |
| --- | --- | --- |
| [Flow](#flow) | A flow that reaches the held item, or a bidirectional flow that leaves it | A flow that leaves the held item, or a bidirectional flow that reaches it |
| [Transformation](#transformation) | A line that produces the held item | A line that consumes it |
| [Conversion](#conversion) | A conversion whose target is the held item | A conversion whose origin is the held item |
| Boundary | A [source](#source) | A [demand](#demand) |

A held item without an entry, or without an exit, is **open**. The balance lists the open held items, each with what it lacks.

- It is a diagnostic, not a rule. A network goes through incomplete states while it is built, one flow at a time, so the balance refuses nothing: a rule only refuses, per [Network Check](implementation.md#network-check).
- The boundary is declared, never guessed from the shape of the network.
- A held item is judged on its own. An actor and its interior need no special case: the held item of the owner of an interior is where the two levels meet (see [Interior](#interior)): an outer flow reaches it and an inner flow leaves it, so it has an entry and an exit like any held item. The balance reads no link between the held items of an actor and the actors of its interior beyond these flows.
- The transformations of the owner of an interior stay on it and count as any transformation: they describe the actor seen from outside, as its interior describes it from within, and the model checks no agreement between the two.
- A transformation is the richer way to link two items when the link is known, such as a product consumed and its empty packaging produced at a customer. A source and a demand state the boundary when it is not.

See [Balance](implementation.md#balance-of-held-items) for the action that lists the open held items.

## Scope

*Definition.*

A **scope** structures the network. It is a lane read on its own — sourcing, production, distribution, a region, a business unit — or the inside of an actor, such as the lines of a plant. Scopes form a tree, and every [actor](#actor) is in exactly one of them. Nesting has one meaning, to structure the model: regions of a company, zones of a factory. It says nothing about drawing.

- A dataset has one **global scope**, the root of the tree. The engine creates it with the dataset, as it creates every singleton, and it is never deleted. An actor created with no scope is in the global scope.
- A scope other than the global scope has exactly one **container**: either **a scope**, which the scope is then a **lane** of, or **an actor**, which the scope is then the **interior** of. It is never both (`scope_one_container`), and it has one unless it is the global scope (`scope_has_container`). The global scope has none.
- An actor owns at most one interior (`interior_unique`). The containers of a scope never lead back to it: a scope is never inside itself, through lanes or through the interiors of its actors (`container_acyclic`).
- A **level** is the global scope or an interior, with the lanes it holds at any depth. The level of a scope is the level that holds it, and the level of an actor is the level of its scope. Whether two scopes are in the same level is the language's [derived relation](implementation.md#needs-of-the-language) `level`, the scope at the root of the lanes that lead to it.
- A lane has a **type**, an instance of `scope_type` such as a region, a market, a subsidiary or a partner, which says what the lane stands for and which a tool uses for its look. The type is mandatory for a lane (`lane_has_type`) and can change. The interior of an actor and the global scope have none (`container_has_no_type`): they are of another nature.
- A scope is named among the scopes that share its container, and a lane can be renamed. The interior of an actor takes no new name: it is the detail of its actor, which is renamed instead. An actor is named in its level (see [Actor](#actor) and [Names](schemas.md#names)).
- A flow connecting actors of different scopes crosses their boundary, and a flow stays in its level (see [Flow](#flow)).
- Scopes are instances of the dataset, never of a type library: a library holds types only. How lanes sit side by side in a drawing belongs to the graph module and not to the model.

## Interior

*Definition.*

The **interior** of an actor is a scope that holds the actors inside it: the lines of a plant, the applications of an IT landscape. It is the detail of the actor, in the same dataset, and the level it opens is read on its own.

The held item of the owner of an interior is where the two levels meet. An outer flow reaches it and an inner flow leaves it, so what links the outside to the inside is the held item the two flows share. No link from flow to flow exists, and the model has no other way to link the two levels.

- An actor with an interior keeps its held items, which are where the two levels meet. It may also hold items that no inner flow uses.
- The [name](#item-at-actor) of a held item tells the held items of one item apart. When an item enters the plant for two lines through one stock, the plant holds it once; when each line has its own supply, the plant holds it twice, under two names.
- The [Balance](#balance) judges each of these held items on its own, as every held item.

## Worked Example

*Example.*

The plant `Lyon` has an interior with two lines, `Line 1` and `Line 2`. Two suppliers, `Supplier 1` and `Supplier 2`, deliver the component `Part A`. All the actors hold `Part A`; the held items of the lines and the suppliers have no name.

**Each supplier feeds one line.** `Lyon` holds `Part A` twice, under the names `for Line 1` and `for Line 2`, which are its two held items.

| Flow | From | To |
| --- | --- | --- |
| Delivery | `Supplier 1` / `Part A` | `Lyon` / `Part A` named `for Line 1` |
| Delivery | `Supplier 2` / `Part A` | `Lyon` / `Part A` named `for Line 2` |
| Supply | `Lyon` / `Part A` named `for Line 1` | `Lyon / Line 1` / `Part A` |
| Supply | `Lyon` / `Part A` named `for Line 2` | `Lyon / Line 2` / `Part A` |

**Both suppliers feed both lines.** `Lyon` holds `Part A` once, with no name, which is its one held item.

| Flow | From | To |
| --- | --- | --- |
| Delivery | `Supplier 1` / `Part A` | `Lyon` / `Part A` |
| Delivery | `Supplier 2` / `Part A` | `Lyon` / `Part A` |
| Supply | `Lyon` / `Part A` | `Lyon / Line 1` / `Part A` |
| Supply | `Lyon` / `Part A` | `Lyon / Line 2` / `Part A` |

The two cases differ by the held items of the plant, and nothing else changes: the actors, the flows between actors and the lines are the same. Each delivery is a flow of the outer level, between the global scope's actors and `Lyon`, and each supply is a flow between `Lyon` and an actor of its interior, so both satisfy `flow_stays_in_level`. A flow from `Supplier 1` straight to `Line 1` would not: the two actors are in different levels, and `Supplier 1` owns no interior. The balance judges each of the held items of the plant, `Lyon` / `Part A` named `for Line 1` and `for Line 2` in the first case and the single `Lyon` / `Part A` in the second: each has an entry, a delivery, and an exit, a supply.

## Location

*Definition.*

A **location** is a geographic place or site where [actors](#actor) operate: a port, a plant site, a city, a customer address.

- A location is a root of the dataset, with no owner and no parent.
- An actor is at most at one location, through its optional `location` relation, which can change. The relation is declared on the actor: the location declares none, and `actors` is generated on it. Several actors can share one location.
- Its position is a `latitude` and a `longitude` in WGS84, in decimal degrees. They are filled in later when unknown, for example by geocoding. The engine gives an unset number the value 0, so a latitude and a longitude that are both 0 mean that the location has no coordinates: the point (0, 0) lies in the open sea, where no site stands.
- It carries an address (`address`, `postal_code`, `city`), a `country_code` (ISO 3166-1 alpha-2), a `un_locode` (UN/LOCODE, five characters) and a `timezone` (IANA name, such as `Europe/Paris`). All are optional, and an empty text means that the value is unset.

## Note

*Definition.*

A **note** is a free-form annotation on one entity of the network: an actor, a flow, an item, a scope, a type, an item at actor, a transformation, a transformation line, a conversion, a source or a demand.

- A note has an id and a `content` in Markdown, in one or more languages.
- It belongs to exactly one annotated entity, through its `annotated` relation, and is deleted with that entity.
- An entity carries any number of notes, none by default, listed by its generated `notes` relation.
- Notes take no part in the network rules.

## Flow Model Overview

*Figure.*

```mermaid
flowchart TB
    ACTOR_TYPE["ACTOR_TYPE"]
    ITEM_TYPE["ITEM_TYPE"]
    TRANSFORMATION_TYPE["TRANSFORMATION_TYPE"]
    FLOW_TYPE["FLOW_TYPE"]
    ROUTE_TYPE["ROUTE_TYPE"]
    SCOPE_TYPE["SCOPE_TYPE"]
    LOCATION["LOCATION"]
    SCOPE["SCOPE"]
    ACTOR["ACTOR"]
    ITEM["ITEM"]
    TRANSFORMATION["TRANSFORMATION"]
    ITEM_AT_ACTOR["ITEM_AT_ACTOR"]
    TRANSFORMATION_LINE["TRANSFORMATION_LINE"]
    CONVERSION["CONVERSION"]
    SOURCE["SOURCE"]
    DEMAND["DEMAND"]
    FLOW["FLOW"]
    ROUTE["ROUTE"]
    ROUTE_STOP["ROUTE_STOP"]

    ACTOR_TYPE -->|"1 types 0..*"| ACTOR
    ITEM_TYPE -->|"1 types 0..*"| ITEM
    TRANSFORMATION_TYPE -->|"1 types 0..*"| TRANSFORMATION
    FLOW_TYPE -->|"0..1 types 0..*"| FLOW
    ROUTE_TYPE -->|"1 categorizes 0..*"| ROUTE
    LOCATION -->|"0..1 locates 0..*"| ACTOR
    SCOPE_TYPE -->|"0..1 types lanes 0..*"| SCOPE
    SCOPE -->|"1 holds 0..*"| ACTOR
    SCOPE -->|"0..1 contains lanes 0..*"| SCOPE
    ACTOR -->|"0..1 owns interior 0..1"| SCOPE
    ACTOR -->|"1 owns 0..*"| ITEM_AT_ACTOR
    ACTOR -->|"1 owns 0..*"| TRANSFORMATION
    ITEM -->|"1 held as 0..*"| ITEM_AT_ACTOR
    TRANSFORMATION -->|"1 owns 1..*"| TRANSFORMATION_LINE
    ITEM_AT_ACTOR -->|"1 consumed / produced as 0..*"| TRANSFORMATION_LINE
    ITEM_AT_ACTOR -->|"1 converted from / to 0..*"| CONVERSION
    ITEM_AT_ACTOR -->|"1 owns 0..*"| SOURCE
    ITEM_AT_ACTOR -->|"1 owns 0..*"| DEMAND
    ITEM_AT_ACTOR -->|"1 leaves 0..*"| FLOW
    ITEM_AT_ACTOR -->|"1 reaches 0..*"| FLOW
    ROUTE -->|"1 owns 0..*"| ROUTE_STOP
    ACTOR -->|"1 stop of 0..*"| ROUTE_STOP
    ROUTE -->|"0..1 travels on 0..*"| FLOW
```

## Domain Type Examples

*Example.*

Example types from the base libraries, by [domain](#flow-domain):

| Domain | Actor types | Item types |
| --- | --- | --- |
| `physical` | Customer, Supplier, Plant, Production line, Warehouse | Raw material, Component, Finished product |
| `information` | Organisation, Planner, ERP system, Customer portal | Message, Order, Invoice, Forecast |
| `financial` | Organisation, Bank, Financial institution | Currency, Value |
| `service` | Service provider, Technician, Resource | Service unit, Intervention |

Example flow types of the `physical` domain are Delivery (`forward`), Subcontracting (`same-level`), and Return and Disposal (`reverse`).

An actor type spanning several domains appears in each of them: a Customer is physical, information and financial; a Service provider is service and physical.
