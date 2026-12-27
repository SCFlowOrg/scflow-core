# SCFLOW model specification

The supply chain flow model: why flows are modelled, the concepts and schemas that describe them, and how they are implemented on the CORE model.

This specification is normative: the code and `module.yaml` follow it. The language it is written in is specified in [`@scfloworg/core`](../../../core/docs/spec/README.md).

## [Why modelling supply chain flows](why-modelling-flows.md)

- [Scoping Gap](why-modelling-flows.md#scoping-gap): Scoping a supply chain network needs a map between throwaway static drawings and rigid network-design software
- [All Flow Domains](why-modelling-flows.md#all-flow-domains): Physical, information, financial and service flows are captured on equal footing, as native flow domains
- [Cross-Functional Dialogue](why-modelling-flows.md#cross-functional-dialogue): One map supports dialogue between supply chain, operations, IT, finance and CSR
- [Durable Flow Map](why-modelling-flows.md#durable-flow-map): A flow map outlives the tool and the mission that produced it: open, auditable, reusable
- [Scoping Granularity](why-modelling-flows.md#scoping-granularity): The model works at scoping granularity, a macro network of up to several hundred actors, not operational detail
- [Detail In Another Document](why-modelling-flows.md#detail-in-another-document): The network has one level; a site that needs a network of its own is another document, and scopes classify actors
- [Typed Vocabulary](why-modelling-flows.md#typed-vocabulary): Every actor and item has a type from a shared, extensible vocabulary (industry verticals, company-specific types)
- [Cross-Functional Overlays](why-modelling-flows.md#cross-functional-overlays): Transverse dimensions (risk, carbon, tariffs, working capital) can be projected onto the network without changing the core
- [Representation Independence](why-modelling-flows.md#representation-independence): Business content is complete on its own; representations (map, Sankey, tiering) reference it, never the reverse
- [Downstream Analysis Input](why-modelling-flows.md#downstream-analysis-input): The map is a reliable input for downstream sizing and analysis, such as buffer positioning or DDMRP, whatever the methodology
- [Natural Language Capture](why-modelling-flows.md#natural-language-capture): The vocabulary is described well enough that a network can be built from a natural-language workshop description

## [The flow model](flow-model.md)

- [Flow Network](flow-model.md#flow-network): A network describes items moving between holders, actors and routes, on flows
- [Flow Domain](flow-model.md#flow-domain): The four domains: physical, information, financial, service
- [Holder](flow-model.md#holder): An actor or a route: what holds items and transforms them, under a name unique among holders
- [Actor](flow-model.md#actor): Where items are consumed, created, transformed, stored or queued; belongs to one or more domains, has at most one scope, and holds no actor
- [Flow](flow-model.md#flow): Links two held items that carry the same item; its ends and its item are derived; travels on the route that holds one of its ends; has an optional flow type
- [Route](flow-model.md#route): How flows travel: the instance, a holder with a route type, ordered stops at scheduled times
- [Item](flow-model.md#item): What moves on a flow and is held by a holder; exactly one domain; a family at scoping granularity
- [Typing](flow-model.md#typing): Every actor, item and transformation has a mandatory type and a flow an optional one, which can change and carries its description and, except for a transformation, its domains
- [Held Item](flow-model.md#held-item): An item held by a holder, under an optional name: inventory, waiting queue, cash, work in progress; the end of a flow
- [Transformation](flow-model.md#transformation): By an actor or a route, the items consumed and produced: a bill of materials generalized to every domain
- [Conversion](flow-model.md#conversion): A holder turns one held item into another held item of the same domain; a shortcut for a transformation of one line consumed and one produced
- [Source](flow-model.md#source): Where a held item enters the network from outside it; several per held item, each open to the facets of a module
- [Demand](flow-model.md#demand): Where a held item leaves the network to outside it; the mirror of a source
- [Balance](flow-model.md#balance): A held item needs an entry and an exit, by flow, transformation, conversion or boundary; the held items without are listed, never refused
- [Missing Route](flow-model.md#missing-route): A flow between two actors without a route is reported, never refused
- [Scope](flow-model.md#scope): A classification of actors, with a name and a type
- [Worked Example](flow-model.md#worked-example): A plant drawn with its held items, its transformation and the flow between its own held items
- [Location](flow-model.md#location): A geographic place or site where actors operate; shared by any number of actors
- [Note](flow-model.md#note): A free-form annotation on any entity of the network, owned by it and written in one or more languages
- [Flow Model Overview](flow-model.md#flow-model-overview): ER diagram of the flow model concepts
- [Domain Type Examples](flow-model.md#domain-type-examples): Example actor and item types in each flow domain

## [The schemas](schemas.md)

- [Flow Model ER Diagram](schemas.md#flow-model-er-diagram): ER diagram of the flow model schemas, their properties and relations
- [flow_domain](schemas.md#flow_domain): The scalar type of a flow domain
- [flow_direction](schemas.md#flow_direction): The scalar type of the direction of a flow type: forward, same-level or reverse
- [transformation_role](schemas.md#transformation_role): The scalar type telling a consumed transformation line from a produced one
- [tag](schemas.md#tag): The scalar type of a free-form tag, a string with no constraint
- [latitude](schemas.md#latitude): The scalar type of a latitude in degrees, WGS84
- [longitude](schemas.md#longitude): The scalar type of a longitude in degrees, WGS84
- [country_code](schemas.md#country_code): The scalar type of an ISO 3166-1 alpha-2 country code
- [un_locode](schemas.md#un_locode): The scalar type of a UN/LOCODE, five characters
- [stop_time](schemas.md#stop_time): The scalar type of the time of a stop, an ISO 8601 duration without years nor months, or empty when unknown
- [annotable](schemas.md#annotable): The base schema of every entity of the flow model, which owns the notes of its instances
- [note](schemas.md#note): A free-form annotation of one entity, written in one or more languages
- [actor_type](schemas.md#actor_type): A type of actor, with the flow domains it belongs to
- [item_type](schemas.md#item_type): A type of item, with the one flow domain it belongs to
- [flow_type](schemas.md#flow_type): A type of flow, with its one flow domain and the direction of its flows
- [holder](schemas.md#holder): What holds items and transforms them, an actor or a route
- [actor](schemas.md#actor): A place in the network where items are held, consumed, produced or queued
- [flow](schemas.md#flow): A connection moving an item from one held item to another
- [item](schemas.md#item): A family of things the network moves and holds
- [held_item](schemas.md#held_item): An item held by an actor or a route, under an optional name
- [transformation_type](schemas.md#transformation_type): A type of transformation, with no flow domain
- [transformation](schemas.md#transformation): A transformation of consumed items into produced items by a holder
- [transformation_line](schemas.md#transformation_line): One item consumed or produced by a transformation
- [conversion](schemas.md#conversion): A conversion of one held item into another held item of the same holder
- [source](schemas.md#source): A place where a held item enters the network from outside it
- [demand](schemas.md#demand): A place where a held item leaves the network to outside it
- [route_type](schemas.md#route_type): A category of transport or exchange, such as road, sea or EDI, with the flow domains it belongs to
- [route](schemas.md#route): How flows travel, an instance of a route type: its route type, a schedule and the bidirectional flag
- [route_stop](schemas.md#route_stop): One ordered stop of a route, at an actor, with its time from the departure of the route
- [scope_type](schemas.md#scope_type): A type of scope, what a scope stands for such as a region, a market, a subsidiary or a partner
- [scope](schemas.md#scope): A classification of actors
- [location](schemas.md#location): A geographic place or site where actors operate
- [document_note](schemas.md#document_note): A titled text about the document as a whole

## [Document notes](document-notes.md)

- [Document Note](document-notes.md#document-note): A titled text about the document as a whole, in one ordered list

## [Implementation](implementation.md)

- [Schemas Package](implementation.md#schemas-package): `@scfloworg/module-scflow-core` is the module `scflow:core`, declared in its manifest `module.yaml`; the schemas are compiled to TypeScript at build time and exported as `SCHEMAS`
- [SCFLOW Model Contribution](implementation.md#scflow-model-contribution): scflow-plugin installs the module `scflow:core` in its environment.
- [Type Libraries](implementation.md#type-libraries): Type libraries are datasets of actor, item, flow and transformation type instances, imported by a network through CORE's import
- [Network Rules](implementation.md#network-rules): The twenty-one rules a network satisfies, each declared on a schema with a stable name reported in `rule_violation`
- [Needs Of The Language](implementation.md#needs-of-the-language): What the model asked of the meta-model: a `unique` that counts an empty relation and a rule path through an abstract schema
- [Route Rules Checked By Actions](implementation.md#route-rules-checked-by-actions): `route_serves_flow` and `route_times_increase` cannot be declared, so the actions that can break them check them; a stop that ends no flow, such as a depot, is a normal case listed by inspect_route
- [Lead Time Of A Flow](implementation.md#lead-time-of-a-flow): leadTimeOnRoute derives the lead time of a flow from the times of the stops where it is loaded and unloaded
- [Network Check](implementation.md#network-check): The engine refuses a breach of a network rule at the end of any transaction; there is no separate check
- [Balance Of Held Items](implementation.md#balance-of-held-items): balanceOf and the read action scflow/inspect_balance list the held items without an entry or an exit, for a person and for an assistant; nothing is refused
- [Missing Routes](implementation.md#missing-routes): scflow/inspect_missing_routes lists the flows between two actors without a route; scflow/preview_missing_routes and scflow/create_missing_routes plan and create their routes
- [Common Flow Domains And Flow Creation](implementation.md#common-flow-domains-and-flow-creation): getCommonFlowDomains lists the flow domains common to two holders, and createFlow creates one flow between the held items of two holders
- [Actor Creation](implementation.md#actor-creation): createActor creates an actor, with a scope only when one is given
