<!-- Generated from module.yaml by the build of the package. Do not edit. -->

# Supply chain flow: concepts

### note

A free-form annotation of one entity, written in one or more languages.

- `annotated`: → annotable (owner, inverse `notes`)
- `content`: localized_markdown

### actor_type

A type of actor, with the flow domains it belongs to.

Extends `annotable`.

- `name`: localized_string
- `description`: localized_markdown
- `domains`: physical | information | financial | service (many)

### item_type

A type of item, with the one flow domain it belongs to.

Extends `annotable`.

- `name`: localized_string
- `description`: localized_markdown
- `domain`: physical | information | financial | service

### flow_type

A type of flow, with the one flow domain it belongs to and the direction of its flows.

Extends `annotable`.

- `name`: localized_string
- `description`: localized_markdown
- `domain`: physical | information | financial | service
- `direction`: forward | same-level | reverse

### actor

A place in the network where items are held, consumed, produced or queued.

Extends `annotable`.

- `name`: string
- `description`: localized_markdown
- `type`: → actor_type (required, inverse `actors`)
- `scope`: → scope (required, inverse `actors`)
- `location`: → location (inverse `actors`)

### flow

A connection moving an item from one held item to another.

Extends `annotable`.

- `description`: localized_markdown
- `from_held_item`: → item_at_actor (required, inverse `outgoing_flows`)
- `to_held_item`: → item_at_actor (required, inverse `incoming_flows`)
- `type`: → flow_type (inverse `flows`)
- `bidirectional`: boolean
- `route`: → route (inverse `flows`)

### item

A family of things the network moves and holds.

Extends `annotable`.

- `name`: string
- `description`: localized_markdown
- `type`: → item_type (required, inverse `items`)

### item_at_actor

An item held at an actor.

Extends `annotable`.

- `actor`: → actor (owner, inverse `held_items`)
- `item`: → item (required, inverse `held_at`)
- `name`: string

### transformation_type

A type of transformation.

Extends `annotable`.

- `name`: localized_string
- `description`: localized_markdown

### transformation

A transformation of consumed items into produced items at an actor.

Extends `annotable`.

- `name`: string
- `description`: localized_markdown
- `type`: → transformation_type (required, inverse `transformations`)
- `actor`: → actor (owner, inverse `transformations`)

### transformation_line

One item consumed or produced by a transformation.

Extends `annotable`.

- `transformation`: → transformation (owner, inverse `lines`)
- `role`: consumed | produced
- `held_item`: → item_at_actor (required, inverse `transformation_lines`)

### conversion

A conversion of one held item into another held item of the same actor.

Extends `annotable`.

- `description`: localized_markdown
- `from_held_item`: → item_at_actor (required, inverse `outgoing_conversions`)
- `to_held_item`: → item_at_actor (required, inverse `incoming_conversions`)

### source

A place where a held item enters the network from outside it.

Extends `annotable`.

- `description`: localized_markdown
- `held_item`: → item_at_actor (owner, inverse `sources`)

### demand

A place where a held item leaves the network to outside it.

Extends `annotable`.

- `description`: localized_markdown
- `held_item`: → item_at_actor (owner, inverse `demands`)

### route_type

A category of transport or exchange, such as road, sea, air, rail, EDI or payment, with the one flow domain it belongs to.

Extends `annotable`.

- `name`: localized_string
- `description`: localized_markdown
- `domain`: physical | information | financial | service

### route

How flows travel, an instance of a route type, such as a shuttle or a weekly round trip, serving ordered stops with a schedule and lead times.

Extends `annotable`.

- `name`: string
- `description`: localized_markdown
- `route_type`: → route_type (required, inverse `routes`)
- `schedule`: localized_string
- `bidirectional`: boolean

### route_stop

One ordered stop of a route at an actor, with the lead time from the previous stop.

Extends `annotable`.

- `route`: → route (owner, inverse `stops`)
- `actor`: → actor (required, inverse `route_stops`)
- `sequence`: integer
- `lead_time`: lead_time
- `reverse_lead_time`: lead_time

### scope_type

A type of scope, what a lane means such as a region, a market, a subsidiary or a partner.

Extends `annotable`.

- `name`: localized_string
- `description`: localized_markdown

### scope

A node of the tree that structures the network, a lane of another scope or the interior of an actor.

Extends `annotable`.

- `name`: localized_string
- `description`: localized_markdown
- `parent_scope`: → scope (inverse `lanes`)
- `owner_actor`: → actor (inverse `interior`)
- `type`: → scope_type (inverse `scopes`)
- `level`: → scope

### global_scope

The root of the tree of scopes, the one scope with no container.

Extends `scope`.

- `name`: localized_string

### location

A geographic place or site where actors operate.

Extends `annotable`.

- `name`: string
- `description`: localized_markdown
- `latitude`: latitude
- `longitude`: longitude
- `address`: string
- `postal_code`: string
- `city`: string
- `country_code`: country_code
- `un_locode`: un_locode
- `timezone`: string

### document_note

A titled text about the document as a whole, written in one or more languages.

- `title`: localized_string
- `content`: localized_markdown
- `position`: integer
