# The flow model

## Flow Network

*Concept.*

A **flow network** describes a supply chain through four entities: [items](#item) move between [actors](#actor) on [flows](#flow), and [transformations](#transformation) turn the items they consume into the items they produce. Actors and [routes](#route) are the two kinds of [holder](#holder): a holder holds items, each being a [held item](#held-item), and owns transformations. A flow carries an item from one held item to another.

The same entities describe every [flow domain](#flow-domain) — a plant shipping products, an ERP system sending orders, a bank transferring payments, a service provider delivering interventions — so one network holds all four domains and the links between them, per [All Flow Domains](why-modelling-flows.md#all-flow-domains).

Every actor, flow and item has a [type](#typing) that gives it its business meaning. A [scope](#scope) classifies actors: an actor has at most one.

The network has one level: an actor holds no actor, and a scope holds no scope. A site that needs a network of its own is described in [another document](why-modelling-flows.md#detail-in-another-document).

A dataset describes one flow network: its actors, routes, flows, items, transformations and scopes are instances of the dataset, and no instance stands for the network itself.

## Flow Domain

*Definition.*

A **flow domain** is the nature of what a flow network moves. It takes one of four values:

| Domain | What moves | What is held |
| --- | --- | --- |
| `physical` | Products, materials | Inventory |
| `information` | Messages, orders, invoices, data | Waiting queues |
| `financial` | Money, value | Cash, assets, liabilities, working capital |
| `service` | Service units | Work in progress, backlog |

The domain of an item is the domain of its type, and is exactly one. A [flow](#flow) declares no domain of its own: its domain is that of the item it carries, which its flow type, when it has one, agrees with. An actor's domains are the domains of its type, one or more: a plant is physical and information, a service provider is service and physical. A route type has one or more domains too: a technician or a document travels in a truck, and a trip consumes energy and driving hours. The domain rules on [held items](#held-item) and [flows](#flow) are stated with each of them.

## Holder

*Definition.*

A **holder** is what holds items and transforms them: an [actor](#actor) or a [route](#route). It is abstract: every holder is one of the two.

- It owns its [held items](#held-item) and its [transformations](#transformation).
- It has a name, unique among the holders of the dataset, so an actor and a route never share one, and a description. See [Names](schemas.md#names).
- Its type gives its [domains](#flow-domain), one or more: the `type` of an actor, the `route_type` of a route. Every item a holder holds is in one of them.

## Actor

*Definition.*

An **actor** is a place in the network where items are held, consumed, produced or queued: a customer, a supplier, a plant, a production line, a warehouse, an ERP system, a planner, a bank, a service provider.

- Its `actor_type` is mandatory, can change, and gives its [domains](#flow-domain), one or more.
- It is a [holder](#holder): it owns its [held items](#held-item) — the items it holds — and its [transformations](#transformation), and its name is unique among the holders.
- It has at most one [scope](#scope), through its optional `scope` relation, which can change.
- It holds no actor. Its inside is its held items, its transformations, its [conversions](#conversion) and the [flows](#flow) between its own held items.
- It can be at one [location](#location), through its optional `location` relation, which can change. Several actors can share a location.

## Flow

*Definition.*

A **flow** connects two [held items](#held-item), one that it leaves and one that it reaches, and moves, transmits or delivers the item from the first to the second: a transportation lane, a communication link, a money wire, a service provision.

- `from_held_item` and `to_held_item` are mandatory; the item moves from the first to the second.
- Its **source**, its **destination** and its **item** are derived and never stored: the holder and the item of `from_held_item` for the source side, and the holder of `to_held_item` for the destination. They are read through the paths `from_held_item.holder`, `to_held_item.holder` and `from_held_item.item`. Where this specification says the source, the destination or the item of a flow, it means these.
- The two held items carry **the same item** (`flow_same_item`) and are **two** (`flow_distinct_held_items`): a flow does not loop on one held item. They may belong to the same actor, which models a transfer between two stocks of one item, such as available stock and quarantine, told apart by the [name](#held-item) of the held item.
- A flow always has an item, so the structure makes true what rules used to state: the ends of a flow hold its item, and the item's domain is among the domains of both actors, since each held item satisfies `held_item_domain`.
- Its two held items can change: a flow is **redirected** to other held items of the same item, and stays the same flow, with its notes, description, type and tags. Its item never changes, and the held item it left stays. Per [Flow Redirection](implementation.md#flow-redirection).
- A flow joins any two held items of one item, whatever their actors and the scopes of these actors, within the rules of the routes below.
- Either end may be held by a [route](#route): the flow then travels on that route (`flow_route_source`, `flow_route_destination`), and its other end is held by an actor of one of its stops. It says that the route loads or unloads the item.
- Its [flow type](#typing) is optional and can change. Deleting a flow type keeps its flows, with no type. It says what the flow means, such as a delivery, a return or a disposal, which its item cannot say: one item moves in flows of opposite meaning, a drug delivered and then returned.
- The item belongs to the domain of the flow type (`flow_item_type_domain`), which is therefore among the domains of both holders.
- Its `bidirectional` flag is a boolean, `false` by default. When `true`, the item may move in both directions; when `false`, only from `from_held_item` to `to_held_item`.
- It has no name. Its two held items and its route identify it (`flow_unique`): two flows that share them are refused, and what else there is to say goes in its description; see [Names](schemas.md#names).
- Its `route` is optional: a flow travels on at most one [route](#route), which says how it travels. A transported flow keeps its two actors on a route: on a round trip they say where the item is loaded and unloaded.
- It may name its `loading_stop`, the stop of its route where it is loaded, and its `unloading_stop`, the stop where it is unloaded, each optional and independent of the other. A named stop is a stop of the route of the flow, at the actor the flow leaves (`flow_loading_stop`) or reaches (`flow_unloading_stop`). Without them the path of the flow is found from its two actors, per [Route](#route).
- A flow between two actors needs a route. It is a [diagnostic](#missing-route), not a rule: such a flow is accepted and reported. A flow inside one actor needs none.

## Route

*Definition.*

A **route** says **how** flows travel, where a [flow](#flow) says **what** moves: a shuttle between two plants, a weekly round trip of a truck, an EDI link, a payment term. A **route type** is the category of transport or exchange: road, sea, air, rail, EDI, payment. A **route** is an instance that serves ordered stops at scheduled times, and it has exactly one route type. A route type is named like the other [types](#typing), `route_type` as `actor_type` and `item_type`.

- It is a [holder](#holder): what happens to an item in transit happens on the route. A route holds an item only when something happens to it there; a transported flow still goes from actor to actor on the route.
- Its `route_type` is mandatory and gives its [domains](#flow-domain), one or more, as an `actor_type` does.
- It has a name, unique among the holders, a description and a `schedule`, a free text in one or more languages such as "every Monday" or "daily at 6:00". The format of a structured schedule is left open.
- It owns its ordered **stops**. A stop is an [actor](#actor), a `sequence` and a `time`, counted from the departure of the route, an ISO 8601 duration such as `P1DT4H` (one day and four hours), unknown when empty. It is the arrival at the stop; waiting is not modelled. The departures are those of the `schedule`. A point-to-point route has two stops; a round trip has more, and an actor may appear at several stops, so a round trip that returns to its start repeats it last (A, B, C, A). A stop may be the end of no flow, such as a transit hub, or a truck depot where a round trip starts and ends. Two consecutive stops make a **leg**.
- The first stop is the departure: its time is zero when empty. Times do not go backwards along the stops (`route_times_increase`).
- Its `bidirectional` flag, `false` by default, says that its stops are served in both orders, such as a shuttle between two plants. The return trip departs from the last stop, and a stop may have a `reverse_time`, counted from that departure, zero when empty on the last stop. While no stop of a route has a `reverse_time`, the return trip mirrors the outbound one: each leg takes the same time in both directions. Once any stop has one, the return trip uses the reverse times only.
- An end of a flow with a route that an actor holds has that actor among the stops of the route (`route_stops_hold_flow_source`, `route_stops_hold_flow_destination`).
- The domain of the item of a flow with a route is among the domains of the route type (`route_item_domain`).
- The domain of the flow type of a flow with a route is among the domains of the route type (`route_flow_type_domain`).
- The route **serves** a flow between two actors (`route_serves_flow`): a stop of the source comes before a stop of the destination, unless the route is bidirectional. A flow that names a stop is served from or to that stop. A [bidirectional](#flow) flow is served in both directions: the route is bidirectional, or its stops also hold a stop of the destination before a stop of the source, as a round trip A, B, A does.
- A transported flow never gets a route implicitly: creating it creates no route. A route is created on its own, or from given flows that share their source and destination.

The **lead time of a flow** on its route is derived, never entered nor stored: the difference between the times of the stop where it is unloaded and the stop where it is loaded. Without named stops, these are the first stop of its source that a stop of its destination follows, and the first such stop of the destination; with one named stop, the other is found the same way. On a bidirectional route, when no such pair exists in the order of the stops, the path runs backwards, on the return trip. A bidirectional flow has a lead time in each direction. A lead time is unknown when one of its two stops has no time, and for a flow with an end held by the route. See [Lead Time Of A Flow](implementation.md#lead-time-of-a-flow).

## Item

*Definition.*

An **item** is what the network moves and holds: a product, a material, a message, an order, an invoice, a currency, a service unit.

At [scoping granularity](why-modelling-flows.md#scoping-granularity), an item is a family — a product family, a message type, a service offering — and not an individual reference such as a SKU.

- Its `item_type` is mandatory and gives its [domain](#flow-domain), exactly one. It can change to another type of the same domain only: the domain of an item never changes, and neither does the domain of an item type. Another domain takes a new type.
- It is defined once in the network and referenced by every [held item](#held-item), [flow](#flow) and [transformation](#transformation) that involves it.

## Typing

*Concept.*

Every [actor](#actor), [item](#item) and [transformation](#transformation) has a type, instance of `actor_type`, `item_type` or `transformation_type` respectively, a [route](#route) has a `route_type`, instance of `route_type`, a [scope](#scope) has a `type`, instance of `scope_type`, and a [flow](#flow) may have a `type`, instance of `flow_type`. The type of an actor, an item, a transformation or a scope and the route type of a route are mandatory; the type of a flow is optional. Each can change.

A type, like a route type, is data: an instance with a name and a description, each in one or more languages, the description written for human and AI readers, per [Natural Language Capture](why-modelling-flows.md#natural-language-capture), and its [domains](#flow-domain) — exactly one for `item_type` and `flow_type`, one or more for `actor_type` and `route_type`, none for `transformation_type` and `scope_type`. Adding a type adds an instance and leaves the model unchanged, which is what [Typed Vocabulary](why-modelling-flows.md#typed-vocabulary) requires. A transformation has no domain: the domain of each item it consumes or produces comes from that item.

A flow type also has a **direction**, which says how its flows run relative to the main stream of the network, so that a tool can tell them apart and lay them out:

| Direction | Meaning |
| --- | --- |
| `forward` (default) | Flows along the main stream, from suppliers to customers, such as a delivery |
| `same-level` | Flows between peers, such as with an overflow warehouse or a subcontractor |
| `reverse` | Against the main stream: reverse logistics (returns, recalls, disposal, empty packaging), and a request, an order or a forecast going upstream to ask for a delivery |

The direction says what the flows of a type mean. A delivery is `forward`, and the information flow that asks the supplier for it, a request, an order or a forecast, is `reverse`, because it goes upstream. It is independent of the `bidirectional` flag of a [flow](#flow), which says whether the item may move both ways between its two ends, and no rule relates them.

An actor type names no scope: a scope belongs to one dataset, and a type library shares its types between datasets.

Types are grouped in libraries, which hold types only. SCFLOW provides a base library for each domain; an industry vertical or a company provides its own library, which a network uses through CORE's `import`.

## Held Item

*Definition.*

A **held item** states that a [holder](#holder) holds an [item](#item): an inventory of products, a queue of orders, a cash balance, a backlog of service work, the goods of a truck while something happens to them.

- It is owned by its holder, through its `holder` relation, and references its item.
- A holder may hold the same item several times. A held item has an optional `name`, empty by default, and a holder holds a given item at most once under a given name (`held_item_unique`): a held item with no name is the single one of its item. The name tells apart two stocks of one item, such as available stock and quarantine. It is not a [name scope](schemas.md#names): it may be empty, and a held item is reached through its holder.
- It is the end of a [flow](#flow): a flow leaves one held item and reaches another. It owns its [sources](#source) and its [demands](#demand), which state where the item enters or leaves the network, per [Balance](#balance).
- The item's domain is among the holder's domains (`held_item_domain`).
- An item held by a holder cannot be deleted: the relation to the item is mandatory, so its deletion is restricted.

## Transformation

*Definition.*

A **transformation** states that a [holder](#holder) consumes items to produce other items: components assembled into a finished product, raw material processed into an intermediate, spare parts and technician hours turned into a maintenance intervention, goods loaded and energy consumed on a trip. It is the bill of materials (BOM) of the holder, generalized to every [domain](#flow-domain). It is an entity of the network in its own right, named like holders and flows.

- It is owned by its holder, where it takes place.
- It has a name that its author writes, with no default, unique among the transformations of its holder; see [Names](schemas.md#names).
- Its `transformation_type` is mandatory and set at creation, like the type of an actor or an item, per [Typing](#typing); it carries no domain.
- Its lines list the consumed items and the produced items.
- Each line references the [held item](#held-item) it consumes or produces. A transformation of an actor keeps to the held items of its actor. A transformation of a route consumes and produces held items of the route or of the actors of its stops, so it references the item of a stop directly when the route loads or unloads what it transforms (`transformation_line_holder`).
- A transformation has at most one line for a given held item and role, per the rule `transformation_line_unique`.
- Consumed and produced items can belong to different domains, as long as each is among the domains of its holder — which is how a service built on products is described, per [All Flow Domains](why-modelling-flows.md#all-flow-domains).

Transformations are what link the flows reaching a holder to the flows leaving it.

## Conversion

*Definition.*

A **conversion** states that a [holder](#holder) turns one [item](#item) it holds into another it holds: a raw material into a part, a part into a finished product, a request into a quote. It is a shortcut for a [transformation](#transformation) of one line consumed and one line produced, which spares its details, and is flow-like: it goes from a held item to a held item as a flow goes from a held item to a held item.

- It links two [held items](#held-item): `from_held_item`, the one it consumes, and `to_held_item`, the one it produces. Both are mandatory and set at creation, and neither changes afterwards. Its holder, its source item and its target item are derived, never stored: `from_held_item.holder`, `from_held_item.item` and `to_held_item.item`.
- The two held items belong to the same holder, where the conversion takes place (`conversion_same_holder`), and they are two (`conversion_distinct_held_items`): a conversion may turn an item into itself under another name, such as available stock into quarantine.
- The domain of the source item and the domain of the target item are identical (`conversion_item_domain`).
- It has no name: its two held items identify it, and there is at most one conversion between two held items (`conversion_unique`). It has an optional description, written in one or more languages; see [Names](schemas.md#names).

A held item referenced by a conversion cannot be released: the relation to the held item is mandatory, so its deletion is restricted, as for a flow.

## Source

*Definition.*

A **source** states that a [held item](#held-item) enters the network at its holder, from outside it, with no flow, transformation or conversion behind it: what a supplier delivers, the empty packaging that a customer ends up with, the raw material that a mine extracts.

- It is owned by one held item, through its `held_item` relation, which is mandatory.
- A held item may carry several sources, none by default. Each is an instance of its own, with an optional description, so that a module adds properties to each one with a [facet](../../../core/docs/spec/meta-model.md#facet).
- It has no name: it is reached by its id.
- It is the entry of a held item at the boundary of the network, per [Balance](#balance). It changes no rule of the network: a held item with a source may also receive flows.

## Demand

*Definition.*

A **demand** states that a [held item](#held-item) leaves the network at its holder, to outside it, with no flow, transformation or conversion after it: what a customer consumes, scrap that is thrown away, an invoice that is archived.

- It is owned by one held item, through its `held_item` relation, which is mandatory.
- A held item may carry several demands, none by default, as it may carry several [sources](#source). Each has an optional description and takes the facets of a module.
- It has no name: it is reached by its id.
- It is the exit of a held item at the boundary of the network, per [Balance](#balance).

A source and a demand belong to a held item, not to an actor, so one actor may be the demand of a product and the source of its empty packaging: a customer holds both items, and the packaging then leaves by a flow to the actor that recycles it.

## Balance

*Rule.*

A held item needs an **entry** and an **exit**. A network where an item enters or leaves a holder with no reason is valid, but it does not make sense: a plant that receives four inputs and ships a finished product, with nothing between them, is not closed.

| | Entry | Exit |
| --- | --- | --- |
| [Flow](#flow) | A flow that reaches the held item, or a bidirectional flow that leaves it | A flow that leaves the held item, or a bidirectional flow that reaches it |
| [Transformation](#transformation) | A line that produces the held item | A line that consumes it |
| [Conversion](#conversion) | A conversion whose target is the held item | A conversion whose origin is the held item |
| Boundary | A [source](#source) | A [demand](#demand) |

A held item without an entry, or without an exit, is **open**. The balance lists the open held items, each with what it lacks.

- It is a diagnostic, not a rule. A network goes through incomplete states while it is built, one flow at a time, so the balance refuses nothing: a rule only refuses, per [Network Check](implementation.md#network-check).
- The boundary is declared, never guessed from the shape of the network.
- A held item is judged on its own.
- A transformation is the richer way to link two items when the link is known, such as a product consumed and its empty packaging produced at a customer. A source and a demand state the boundary when it is not.

See [Balance](implementation.md#balance-of-held-items) for the action that lists the open held items.

## Missing Route

*Rule.*

A [flow](#flow) between two actors needs a [route](#route). A flow between two actors with no route is valid, and it is **reported**, like an open held item: a network is built one flow at a time, so nothing is refused. A flow between two held items of one actor needs no route. A flow with an end held by a route always travels on it.

The missing routes can be created together, never implicitly: one route per pair of actors and [domain](#flow-domain), such as a truck and an EDI link, bidirectional when flows go both ways, with two stops and no times. An existing route that serves a flow is used instead and is not modified. No route with several stops is made this way.

See [Missing Routes](implementation.md#missing-routes) for the actions that list and create them.

## Scope

*Definition.*

A **scope** classifies actors: sourcing, production, distribution, a region, a business unit, a partner. It structures nothing else.

- An actor has at most one scope. A scope holds no scope, and no rule of the network reads the scope of an actor.
- A scope has a name, unique among the scopes of the dataset, which can change.
- A scope has a **type**, an instance of `scope_type` such as a region, a market, a subsidiary or a partner, which says what the scope stands for and which a tool uses for its look. The type is mandatory and can change.
- Deleting a scope keeps its actors, which have no scope afterwards.
- Scopes are instances of the dataset, never of a type library: a library holds types only. How a tool draws them belongs to the graph module and not to the model.

## Worked Example

*Example.*

A supplier, `Supplier 1`, delivers the component `Part A` to the plant `Lyon`, which assembles the finished product `Pump` and ships it to the customer `Customer 1`. A second supplier, `Supplier 2`, delivers `Part A` for quality control first.

`Lyon` holds `Part A` twice, under no name and under the name `to inspect`, and holds `Pump`.

| Flow | From | To |
| --- | --- | --- |
| Delivery | `Supplier 1` / `Part A` | `Lyon` / `Part A` |
| Delivery | `Supplier 2` / `Part A` | `Lyon` / `Part A` named `to inspect` |
| Release | `Lyon` / `Part A` named `to inspect` | `Lyon` / `Part A` |
| Delivery | `Lyon` / `Pump` | `Customer 1` / `Pump` |

The three deliveries between actors have no route, so the diagnostic of [missing routes](#missing-route) reports them until a route carries them; `Release`, inside `Lyon`, needs none.

The inside of `Lyon` is what it holds, the flow `Release` between two of its own held items, and a transformation that consumes `Part A` and produces `Pump`. The balance judges each held item of the plant on its own: `Part A` named `to inspect` has an entry, a delivery, and an exit, the release; `Part A` has two entries and an exit, the transformation; `Pump` has an entry, the transformation, and an exit, a delivery.

## Location

*Definition.*

A **location** is a geographic place or site where [actors](#actor) operate: a port, a plant site, a city, a customer address.

- A location is a root of the dataset, with no owner and no parent.
- An actor is at most at one location, through its optional `location` relation, which can change. The relation is declared on the actor: the location declares none, and `actors` is generated on it. Several actors can share one location.
- Its position is a `latitude` and a `longitude` in WGS84, in decimal degrees. They are filled in later when unknown, for example by geocoding. The engine gives an unset number the value 0, so a latitude and a longitude that are both 0 mean that the location has no coordinates: the point (0, 0) lies in the open sea, where no site stands.
- It carries an address (`address`, `postal_code`, `city`), a `country_code` (ISO 3166-1 alpha-2), a `un_locode` (UN/LOCODE, five characters) and a `timezone` (IANA name, such as `Europe/Paris`). All are optional, and an empty text means that the value is unset.

## Note

*Definition.*

A **note** is a free-form annotation on one entity of the network: an actor, a route, a flow, an item, a scope, a type, a held item, a transformation, a transformation line, a conversion, a source or a demand.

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
    HOLDER["HOLDER (abstract)"]
    ACTOR["ACTOR"]
    ITEM["ITEM"]
    TRANSFORMATION["TRANSFORMATION"]
    HELD_ITEM["HELD_ITEM"]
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
    SCOPE_TYPE -->|"1 types 0..*"| SCOPE
    SCOPE -->|"0..1 classifies 0..*"| ACTOR
    ACTOR -.->|"extends"| HOLDER
    ROUTE -.->|"extends"| HOLDER
    HOLDER -->|"1 owns 0..*"| HELD_ITEM
    HOLDER -->|"1 owns 0..*"| TRANSFORMATION
    ITEM -->|"1 held as 0..*"| HELD_ITEM
    TRANSFORMATION -->|"1 owns 1..*"| TRANSFORMATION_LINE
    HELD_ITEM -->|"1 consumed / produced as 0..*"| TRANSFORMATION_LINE
    HELD_ITEM -->|"1 converted from / to 0..*"| CONVERSION
    HELD_ITEM -->|"1 owns 0..*"| SOURCE
    HELD_ITEM -->|"1 owns 0..*"| DEMAND
    HELD_ITEM -->|"1 leaves 0..*"| FLOW
    HELD_ITEM -->|"1 reaches 0..*"| FLOW
    ROUTE -->|"1 owns 0..*"| ROUTE_STOP
    ACTOR -->|"1 stop of 0..*"| ROUTE_STOP
    ROUTE -->|"0..1 travels on 0..*"| FLOW
    ROUTE_STOP -->|"0..1 loads / unloads 0..*"| FLOW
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
