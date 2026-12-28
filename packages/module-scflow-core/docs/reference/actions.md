<!-- Generated from module.yaml by the build of the package. Do not edit. -->

# Supply chain flow: actions

### `scflow/create_actor`

Create an actor. Creates an actor of a given type in the network, optionally with a scope and at a location, and returns it. The scope classifies the actor, such as sourcing, production or a region; neither the scope nor the location has a default. An actor holds no actor: what happens inside it is its held items, transformations, conversions and the flows between its own held items.

Flags: writes `actor`.

Parameters:
- `name` (string, required): Name of the actor, unique among the actors.
- `type` (reference (name or id) of actor_type, required): Id or name of the actor type. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `scope` (reference (name or id) of scope): Id or name of the scope that classifies the actor; none when omitted. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `location` (reference (name or id) of location): Id or name of the location of the actor; none when omitted. Give its name; never give an id you were not given.
- `description` (text or map language → text): Markdown description of the actor.
- `tags` (list of string): Tags of the actor.

Examples:

```
scflow/create_actor {"name":"text","type":"<actor_type>"}
scflow/create_actor {"name":"text","type":"<actor_type>","scope":"<scope>","location":"<location>","description":"text","tags":["text"]}
```

### `scflow/update_actor`

Update an actor. Changes the name, description, type, scope, location or tags of an actor and returns it. Only the given properties change; scope and location accept null to clear the relation. A change of type that breaks a rule on the held items of the actor is refused.

Flags: writes `actor`.

Parameters:
- `id` (reference (name or id) of actor, required): Id or name of the actor to update. Give its name; never give an id you were not given.
- `name` (string): New name of the actor.
- `description` (text or map language → text): New Markdown description; each given language replaces the same language, the others are kept.
- `type` (reference (name or id) of actor_type): Id or name of the new actor type. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `scope` (reference (name or id) of scope): Id or name of the new scope, or null to remove the scope of the actor. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `location` (reference (name or id) of location): Id or name of the new location, or null to remove the location of the actor. Give its name; never give an id you were not given.
- `tags` (list of string): New tags; they replace the current ones.

Examples:

```
scflow/update_actor {"id":"<actor>"}
scflow/update_actor {"id":"<actor>","name":"text","description":"text","type":"<actor_type>","scope":"<scope>","location":"<location>","tags":["text"]}
```

### `scflow/delete_actor`

Delete an actor. Deletes an actor. It is refused while flows, held items, transformations, conversions or stops of routes reference the actor, unless cascade is true, which deletes the flows that leave or reach its held items, the items it holds, its transformations and conversions, the stops of routes at it, and the notes of every deleted entity.

Flags: destructive; writes `actor`, `flow`, `held_item`, `source`, `demand`, `transformation`, `transformation_line`, `conversion`, `route_stop`.

Parameters:
- `id` (reference (name or id) of actor, required): Id or name of the actor to delete. Give its name; never give an id you were not given.
- `cascade` (boolean): When true, also deletes the flows of the held items, the held items, the transformations, the conversions and the notes.

Examples:

```
scflow/delete_actor {"id":"<actor>"}
scflow/delete_actor {"id":"<actor>","cascade":true}
```

### `scflow/delete_actor_type`

Delete an actor type. Deletes an actor type. It is refused while actors have this type, unless cascade is true, which deletes those actors first, each with the cascade of scflow/delete_actor.

Flags: destructive; writes `actor`, `flow`, `held_item`, `source`, `demand`, `transformation`, `transformation_line`, `conversion`, `route_stop`, `actor_type`.

Parameters:
- `id` (reference (name or id) of actor_type, required): Id or name of the actor type to delete. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `cascade` (boolean): When true, also deletes the actors of this type with their flows, held items, transformations and notes.

Examples:

```
scflow/delete_actor_type {"id":"<actor_type>"}
scflow/delete_actor_type {"id":"<actor_type>","cascade":true}
```

### `scflow/delete_scope`

Delete a scope. Deletes a scope and returns its id. The actors it classifies are kept and have no scope afterwards. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.

Flags: destructive; writes `scope`, `actor`.

Parameters:
- `id` (reference (name or id) of scope, required): Id or name of the scope to delete. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `cascade` (boolean): Has no effect: deleting a scope never deletes an actor.

Examples:

```
scflow/delete_scope {"id":"<scope>"}
scflow/delete_scope {"id":"<scope>","cascade":true}
```

### `scflow/create_actor_type`

Create an actor type. Creates an actor type with the flow domains its actors can exchange, and returns it.

Flags: writes `actor_type`.

Parameters:
- `name` (text or map language → text, required): Name of the actor type, a string or a map of language to string.
- `domains` (list of physical | information | financial | service): Flow domains of the type; physical when omitted.
- `description` (text or map language → text): Markdown description of the actor type.
- `tags` (list of string): Tags of the actor type.

Examples:

```
scflow/create_actor_type {"name":"text"}
scflow/create_actor_type {"name":"text","domains":["physical"],"description":"text","tags":["text"]}
```

### `scflow/create_scope`

Create a scope. Creates a scope and returns it. A scope classifies actors, such as SOURCE, MAKE, DELIVER, a region or a partner; an actor has at most one. Its type is mandatory.

Flags: writes `scope`.

Parameters:
- `name` (text or map language → text, required): Name of the scope, a string or a map of language to string.
- `description` (text or map language → text): Markdown description of the scope.
- `type` (reference (name or id) of scope_type, required): Id or name of the scope type. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `tags` (list of string): Tags of the scope.

Examples:

```
scflow/create_scope {"name":"text","type":"<scope_type>"}
scflow/create_scope {"name":"text","description":"text","type":"<scope_type>","tags":["text"]}
```

### `scflow/update_scope`

Update a scope. Changes the name, description, type or tags of a scope and returns it. Only the given properties change. A name already taken by another scope is refused.

Flags: writes `scope`.

Parameters:
- `id` (reference (name or id) of scope, required): Id or name of the scope to update. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `name` (text or map language → text): New name of the scope, a string or a map of language to string; each given language replaces the same language, the others are kept.
- `description` (text or map language → text): New Markdown description; each given language replaces the same language, the others are kept.
- `type` (reference (name or id) of scope_type): Id or name of the new scope type. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `tags` (list of string): New tags; they replace the current ones.

Examples:

```
scflow/update_scope {"id":"<scope>"}
scflow/update_scope {"id":"<scope>","name":"text","description":"text","type":"<scope_type>","tags":["text"]}
```

### `scflow/create_scope_type`

Create a scope type. Creates a scope type, what a scope stands for such as a region, a market, a subsidiary or a partner, and returns it. Every scope has one.

Flags: writes `scope_type`.

Parameters:
- `name` (text or map language → text, required): Name of the scope type, a string or a map of language to string.
- `description` (text or map language → text): Markdown description of the scope type.
- `tags` (list of string): Tags of the scope type.

Examples:

```
scflow/create_scope_type {"name":"text"}
scflow/create_scope_type {"name":"text","description":"text","tags":["text"]}
```

### `scflow/delete_scope_type`

Delete a scope type. Deletes a scope type. It is refused while scopes have this type, unless cascade is true, which deletes those scopes first; their actors are kept and have no scope afterwards.

Flags: destructive; writes `scope_type`, `scope`, `actor`.

Parameters:
- `id` (reference (name or id) of scope_type, required): Id or name of the scope type to delete. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `cascade` (boolean): When true, also deletes the scopes of this type; their actors are kept.

Examples:

```
scflow/delete_scope_type {"id":"<scope_type>"}
scflow/delete_scope_type {"id":"<scope_type>","cascade":true}
```

### `scflow/create_flow_type`

Create a flow type. Creates a flow type, what a flow means such as a delivery, a return or a disposal, bound to one flow domain (physical, information, financial or service), with the direction of its flows, and returns it.

Flags: writes `flow_type`.

Parameters:
- `name` (text or map language → text, required): Name of the flow type, a string or a map of language to string.
- `domain` (physical | information | financial | service, required): The flow domain of the flows of this type.
- `direction` (forward | same-level | reverse): Direction of the flows of this type: forward (default), along the main stream from suppliers to customers; same-level, between peers such as an overflow warehouse or a subcontractor; reverse, against the main stream, as reverse logistics (returns, recalls, disposal, empty packaging) and as a request, an order or a forecast going upstream to ask for a delivery, while the delivery itself stays forward. Independent of the bidirectional flag of a flow.
- `description` (text or map language → text): Markdown description of the flow type.
- `tags` (list of string): Tags of the flow type.

Examples:

```
scflow/create_flow_type {"name":"text","domain":"physical"}
scflow/create_flow_type {"name":"text","domain":"physical","direction":"forward","description":"text","tags":["text"]}
```

### `scflow/delete_flow_type`

Delete a flow type. Deletes a flow type and returns its id. The flows that have this type are kept and have no type afterwards. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.

Flags: destructive; writes `flow_type`, `flow`.

Parameters:
- `id` (reference (name or id) of flow_type, required): Id or name of the flow type to delete. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `cascade` (boolean): Has no effect: deleting a flow type never deletes a flow.

Examples:

```
scflow/delete_flow_type {"id":"<flow_type>"}
scflow/delete_flow_type {"id":"<flow_type>","cascade":true}
```

### `scflow/create_flow`

Create a flow. Creates a flow that carries an item from a source to a destination, each an actor or a route, and returns it. Give source, destination and item, or from_held_item and to_held_item, the held items that exist, as a sheet does; the two forms are not mixed. A flow links two held items: the held item of the item at the source, found by source_name (empty by default), and the one at the destination, found by destination_name; the holder that does not hold the item under that name yet holds it afterwards, and the domain of the item must be among the domains of both. The same held item twice is refused: to transfer an item between two stocks of one holder, such as available stock and quarantine, give a source_name or a destination_name that differs. Set bidirectional to true so that the flow carries items in both directions; it is one-way otherwise. A flow has no name: its two held items and its route identify it, and the description holds what else there is to say. Give type to say what the flow means: its domain must be the domain of the item. Give route to make the flow travel on an existing route, as scflow/set_flow_route does; creating a flow never creates a route. A flow from or to a route, which loads or unloads the item, travels on that route without giving it, and its other end is an actor of one of its stops. loading_stop and unloading_stop name the stops of the route where the flow is loaded and unloaded, when its actors alone do not say which. A flow between two actors needs a route: without one it is accepted and reported by scflow/inspect_missing_routes.

Flags: writes `flow`, `held_item`.

Parameters:
- `source` (reference (name or id) of holder): Id or name of the actor or route the flow starts from; required with destination and item, unless the held items are given. Give its name; never give an id you were not given.
- `destination` (reference (name or id) of holder): Id or name of the actor or route the flow arrives at; required with source and item, unless the held items are given. Give its name; never give an id you were not given.
- `item` (reference (name or id) of item): Id or name of the item the flow carries; required with source and destination, unless the held items are given. Give its name; never give an id you were not given.
- `from_held_item` (id of held_item): Id of the held item the flow leaves, in place of source, item and source_name.
- `to_held_item` (id of held_item): Id of the held item the flow reaches, in place of destination, item and destination_name.
- `source_name` (string): Name of the held item the flow leaves at the source, such as `quarantine`; empty when omitted.
- `destination_name` (string): Name of the held item the flow reaches at the destination, such as `quarantine`; empty when omitted.
- `type` (reference (name or id) of flow_type): Id or name of the flow type; none when omitted. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `bidirectional` (boolean): Whether the flow carries items in both directions; false when omitted.
- `route` (reference (name or id) of route): Id or name of the route the flow travels on; none when omitted. Give its name; never give an id you were not given.
- `loading_stop` (id of route_stop): Id of the stop of the route where the flow is loaded, a stop at its source; optional.
- `unloading_stop` (id of route_stop): Id of the stop of the route where the flow is unloaded, a stop at its destination; optional.
- `description` (text or map language → text): Markdown description of the flow.
- `tags` (list of string): Tags of the flow.

Examples:

```
scflow/create_flow {}
scflow/create_flow {"source":"<holder>","destination":"<holder>","item":"<item>","from_held_item":"<held_item>","to_held_item":"<held_item>","source_name":"text","destination_name":"text","type":"<flow_type>","bidirectional":true,"route":"<route>","loading_stop":"<route_stop>","unloading_stop":"<route_stop>","description":"text","tags":["text"]}
```

### `scflow/update_flow`

Update a flow. Changes the ends, type, bidirectional flag, description or tags of a flow and returns it. Only the given properties change; type accepts null to remove it. A type whose domain differs from the item or the route of the flow is refused. To redirect a flow, keeping its id and its notes, change its ends: give from_held_item or to_held_item, held items that exist, or source, source_name, destination or destination_name; the two forms are not mixed. An end is then held by the given holder, or its current one, under the given name, empty by default, so destination_name alone changes the stock at the same holder; a holder that does not hold the item under that name yet holds it afterwards, and the old held item stays. The item of a flow never changes: a held item of another item, a holder outside its domain and the same held item twice are refused. A redirected flow keeps its route when the route still serves it and otherwise leaves it, given in left_route; no route is created, an end on a route puts the flow on that route, and the loading and unloading stops that no longer fit are cleared. Making a flow bidirectional is refused when its route does not serve the other direction. Its route changes with scflow/set_flow_route.

Flags: writes `flow`, `held_item`.

Parameters:
- `id` (id of flow, required): Id of the flow to update.
- `from_held_item` (id of held_item): Id of the held item the flow leaves from now on, in place of source and source_name.
- `to_held_item` (id of held_item): Id of the held item the flow reaches from now on, in place of destination and destination_name.
- `source` (reference (name or id) of holder): Id or name of the actor or route the flow starts from now on. Give its name; never give an id you were not given.
- `destination` (reference (name or id) of holder): Id or name of the actor or route the flow arrives at from now on. Give its name; never give an id you were not given.
- `source_name` (string): Name of the held item the flow leaves at the source, such as `quarantine`; empty when omitted with source.
- `destination_name` (string): Name of the held item the flow reaches at the destination, such as `quarantine`; empty when omitted with destination.
- `type` (reference (name or id) of flow_type): Id or name of the new flow type, or null to remove the type of the flow. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `bidirectional` (boolean): Whether the flow carries items in both directions.
- `description` (text or map language → text): New Markdown description; each given language replaces the same language, the others are kept.
- `tags` (list of string): New tags; they replace the current ones.

Examples:

```
scflow/update_flow {"id":"<flow>"}
scflow/update_flow {"id":"<flow>","from_held_item":"<held_item>","to_held_item":"<held_item>","source":"<holder>","destination":"<holder>","source_name":"text","destination_name":"text","type":"<flow_type>","bidirectional":true,"description":"text","tags":["text"]}
```

### `scflow/delete_flow`

Delete a flow. Deletes a flow and returns its id. The items held by its ends are kept. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.

Flags: destructive; writes `flow`.

Parameters:
- `id` (id of flow, required): Id of the flow to delete.
- `cascade` (boolean): Has no effect: nothing depends on a flow but its notes, which are always deleted with it.

Examples:

```
scflow/delete_flow {"id":"<flow>"}
scflow/delete_flow {"id":"<flow>","cascade":true}
```

### `scflow/create_route_type`

Create a route type. Creates a route type, the category of transport or exchange such as road, sea, air, rail, EDI or payment, with one or more flow domains (physical, information, financial or service) of what its routes hold and transport, and returns it. A route type is the category; a route is the instance.

Flags: writes `route_type`.

Parameters:
- `name` (text or map language → text, required): Name of the route type, a string or a map of language to string.
- `domains` (list of physical | information | financial | service, required): The flow domains of the routes of this route type.
- `description` (text or map language → text): Markdown description of the route type.
- `tags` (list of string): Tags of the route type.

Examples:

```
scflow/create_route_type {"name":"text","domains":["physical"]}
scflow/create_route_type {"name":"text","domains":["physical"],"description":"text","tags":["text"]}
```

### `scflow/delete_route_type`

Delete a route type. Deletes a route type. It is refused while routes have this route type, unless cascade is true, which deletes those routes first, each with the cascade of scflow/delete_route.

Flags: destructive; writes `route_type`, `route`, `route_stop`, `flow`, `held_item`, `source`, `demand`, `transformation`, `transformation_line`, `conversion`.

Parameters:
- `id` (reference (name or id) of route_type, required): Id or name of the route type to delete. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `cascade` (boolean): When true, also deletes the routes of this route type, each with the cascade of scflow/delete_route.

Examples:

```
scflow/delete_route_type {"id":"<route_type>"}
scflow/delete_route_type {"id":"<route_type>","cascade":true}
```

### `scflow/create_route`

Create a route. Creates a route, the instance that says how flows travel (a shuttle, a weekly round trip, an EDI link), of a given route type, with no stop and no flow yet, and returns it. Add its stops with scflow/add_route_stop and assign flows with scflow/set_flow_route. Set bidirectional to true when the stops are served in both orders; it is false otherwise. The schedule is a free text.

Flags: writes `route`.

Parameters:
- `name` (string, required): Name of the route, unique among the actors and the routes.
- `route_type` (reference (name or id) of route_type, required): Id or name of the route type. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `description` (text or map language → text): Markdown description of the route.
- `schedule` (text or map language → text): Schedule of the route as a free text, such as every Monday.
- `bidirectional` (boolean): Whether the stops are served in both orders; false when omitted.
- `tags` (list of string): Tags of the route.

Examples:

```
scflow/create_route {"name":"text","route_type":"<route_type>"}
scflow/create_route {"name":"text","route_type":"<route_type>","description":"text","schedule":"text","bidirectional":true,"tags":["text"]}
```

### `scflow/update_route`

Update a route. Changes the name, description, route type, schedule, bidirectional flag or tags of a route and returns it. Only the given properties change; null clears the description or the schedule. A change of route type whose domains lack those of the items it holds or carries, or of the types of its flows, is refused, and so is making a route one-way while a flow needs it in the other direction.

Flags: writes `route`.

Parameters:
- `id` (reference (name or id) of route, required): Id or name of the route to update. Give its name; never give an id you were not given.
- `name` (string): New name of the route.
- `description` (text or map language → text): New Markdown description; each given language replaces the same language, the others are kept. null removes the description.
- `route_type` (reference (name or id) of route_type): Id or name of the new route type. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `schedule` (text or map language → text): New schedule; each given language replaces the same language, the others are kept. null removes the schedule.
- `bidirectional` (boolean): Whether the stops are served in both orders.
- `tags` (list of string): New tags; they replace the current ones.

Examples:

```
scflow/update_route {"id":"<route>"}
scflow/update_route {"id":"<route>","name":"text","description":"text","route_type":"<route_type>","schedule":"text","bidirectional":true,"tags":["text"]}
```

### `scflow/delete_route`

Delete a route. Deletes a route with its stops and notes, and returns its id. It is refused while flows travel on the route or the route holds items or transformations, unless cascade is true, which deletes its held items, with their flows, and its transformations; the flows it only transports are kept, on no route.

Flags: destructive; writes `route`, `route_stop`, `flow`, `held_item`, `source`, `demand`, `transformation`, `transformation_line`, `conversion`.

Parameters:
- `id` (reference (name or id) of route, required): Id or name of the route to delete. Give its name; never give an id you were not given.
- `cascade` (boolean): When true, also deletes what the route holds and clears the route of the flows it only transports.

Examples:

```
scflow/delete_route {"id":"<route>"}
scflow/delete_route {"id":"<route>","cascade":true}
```

### `scflow/add_route_stop`

Add a stop to a route. Adds a stop at an actor to a route, at the position given by sequence (1 for the first stop), or after the last stop when sequence is omitted, and returns it. The stops from that position on move one place down. An actor may have several stops on one route, such as the start and the end of a round trip. time is the arrival at the stop counted from the departure of the route, such as P1DT4H; the first stop counts as zero. reverse_time is the arrival on the return trip of a bidirectional route, counted from the departure at the last stop; while no stop has one, the return mirrors the outbound trip. Times that go backwards along the stops are refused.

Flags: writes `route_stop`.

Parameters:
- `route` (reference (name or id) of route, required): Id or name of the route. Give its name; never give an id you were not given.
- `actor` (reference (name or id) of actor, required): Id or name of the actor of the stop. Give its name; never give an id you were not given.
- `sequence` (integer): Position of the stop, from 1; after the last stop when omitted.
- `time` (string): Time of the arrival at the stop from the departure of the route, an ISO 8601 duration without years nor months, such as P1DT4H.
- `reverse_time` (string): Time of the arrival at the stop on the return trip, from the departure at the last stop.
- `tags` (list of string): Tags of the stop.

Examples:

```
scflow/add_route_stop {"route":"<route>","actor":"<actor>"}
scflow/add_route_stop {"route":"<route>","actor":"<actor>","sequence":1,"time":"text","reverse_time":"text","tags":["text"]}
```

### `scflow/update_route_stop`

Update a stop of a route. Moves a stop of a route to another position, given by sequence, or changes its times or tags, and returns it. The other stops keep their order. null clears a time. A move after which the route no longer serves one of its flows, a stop of the source before a stop of the destination, is refused, and so is a change after which the times go backwards along the stops.

Flags: writes `route_stop`.

Parameters:
- `id` (id of route_stop, required): Id of the stop.
- `sequence` (integer): New position of the stop, from 1, at most the number of stops.
- `time` (string,null): New time of the stop from the departure of the route; null clears it.
- `reverse_time` (string,null): New time of the stop on the return trip; null clears it.
- `tags` (list of string): New tags; they replace the current ones.

Examples:

```
scflow/update_route_stop {"id":"<route_stop>"}
scflow/update_route_stop {"id":"<route_stop>","sequence":1,"time":"text","reverse_time":"text","tags":["text"]}
```

### `scflow/remove_route_stop`

Remove a stop from a route. Removes a stop from its route and returns its id; the following stops move one place up. It is refused when a flow of the route needs the stop: its source or destination would no longer be a stop, no stop of its source would come before a stop of its destination, or the flow names it as its loading or unloading stop. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.

Flags: destructive; writes `route_stop`.

Parameters:
- `id` (id of route_stop, required): Id of the stop to remove.
- `cascade` (boolean): Has no effect: nothing depends on a stop but its notes, which are always deleted with it.

Examples:

```
scflow/remove_route_stop {"id":"<route_stop>"}
scflow/remove_route_stop {"id":"<route_stop>","cascade":true}
```

### `scflow/set_flow_route`

Set the route of a flow. Makes a flow travel on a route, or on none with null, and returns the flow. A flow travels on at most one route, so this replaces its route. The source and the destination of the flow must be stops of the route, a stop of the source before a stop of the destination unless the route is bidirectional; a bidirectional flow also needs the other direction. The item and the type of the flow must be in a domain of the route type. loading_stop and unloading_stop name the stops where the flow is loaded and unloaded; the one that is not given is cleared.

Flags: writes `flow`.

Parameters:
- `id` (id of flow, required): Id of the flow.
- `route` (reference (name or id) of route, required): Id or name of the route, or null to take the flow off its route. Give its name; never give an id you were not given.
- `loading_stop` (id of route_stop): Id of the stop of the route where the flow is loaded, or null; cleared when omitted.
- `unloading_stop` (id of route_stop): Id of the stop of the route where the flow is unloaded, or null; cleared when omitted.

Examples:

```
scflow/set_flow_route {"id":"<flow>","route":"<route>"}
scflow/set_flow_route {"id":"<flow>","route":"<route>","loading_stop":"<route_stop>","unloading_stop":"<route_stop>"}
```

### `scflow/create_route_from_flows`

Create a route from flows. Creates a route of a given route type for flows that share their source and their destination and travel on no route yet, with two stops, the source then the destination, makes the flows travel on it and returns it. The items and the types of the flows must be in a domain of the route type. time is the duration from the source to the destination, and reverse_time the duration back. The route is bidirectional when bidirectional is true, or when it is omitted and one of the flows is bidirectional.

Flags: writes `route`, `route_stop`, `flow`.

Parameters:
- `flows` (list of id of flow, required): Ids of the flows, at least one.
- `route_type` (reference (name or id) of route_type, required): Id or name of the route type. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `name` (string, required): Name of the route, unique among the actors and the routes.
- `description` (text or map language → text): Markdown description of the route.
- `schedule` (text or map language → text): Schedule of the route as a free text, such as every Monday.
- `bidirectional` (boolean): Whether the route serves its stops in both orders; true when omitted and a flow is bidirectional.
- `time` (string): Time of the arrival at the destination from the departure at the source, an ISO 8601 duration without years nor months.
- `reverse_time` (string): Time of the arrival back at the source on the return trip, from the departure at the destination.
- `tags` (list of string): Tags of the route.

Examples:

```
scflow/create_route_from_flows {"flows":["<flow>"],"route_type":"<route_type>","name":"text"}
scflow/create_route_from_flows {"flows":["<flow>"],"route_type":"<route_type>","name":"text","description":"text","schedule":"text","bidirectional":true,"time":"text","reverse_time":"text","tags":["text"]}
```

### `scflow/inspect_route`

Inspect a route. Describes a route: its route type and domains, its stops in order with their times, and each of its flows with its lead time, the difference between the times of the stops where it is unloaded and loaded; a bidirectional flow also has the lead time back. A lead time is null when one of the two stops has no time, and for a flow from or to the route itself. stops_without_flow lists the stops that are the end of no flow of the route, such as a transit hub or a truck depot where a round trip starts and ends. It changes nothing.

Flags: read-only.

Parameters:
- `id` (reference (name or id) of route, required): Id or name of the route. Give its name; never give an id you were not given.

Examples:

```
scflow/inspect_route {"id":"<route>"}
```

### `scflow/create_item_type`

Create an item type. Creates an item type, a category of items bound to one flow domain (physical, information, financial or service), and returns it.

Flags: writes `item_type`.

Parameters:
- `name` (text or map language → text, required): Name of the item type, a string or a map of language to string.
- `domain` (physical | information | financial | service, required): The flow domain of the items of this type.
- `description` (text or map language → text): Markdown description of the item type.
- `tags` (list of string): Tags of the item type.

Examples:

```
scflow/create_item_type {"name":"text","domain":"physical"}
scflow/create_item_type {"name":"text","domain":"physical","description":"text","tags":["text"]}
```

### `scflow/create_item`

Create an item. Creates an item, a family of things the network moves and holds, of a given item type, and returns it.

Flags: writes `item`.

Parameters:
- `name` (string, required): Name of the item, unique among the items; a code such as a SKU is a name, other details go in the description.
- `type` (reference (name or id) of item_type, required): Id or name of the item type. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `description` (text or map language → text): Markdown description of the item.
- `tags` (list of string): Tags of the item.

Examples:

```
scflow/create_item {"name":"text","type":"<item_type>"}
scflow/create_item {"name":"text","type":"<item_type>","description":"text","tags":["text"]}
```

### `scflow/update_item`

Update an item. Changes the name, description or type of an item and returns it. Only the given properties change. The new type must have the domain of the current one: the domain of an item never changes.

Flags: writes `item`.

Parameters:
- `id` (reference (name or id) of item, required): Id or name of the item to update. Give its name; never give an id you were not given.
- `name` (string): New name of the item.
- `description` (text or map language → text): New Markdown description; each given language replaces the same language, the others are kept.
- `type` (reference (name or id) of item_type): Id or name of the new item type. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `tags` (list of string): New tags; they replace the current ones.

Examples:

```
scflow/update_item {"id":"<item>"}
scflow/update_item {"id":"<item>","name":"text","description":"text","type":"<item_type>","tags":["text"]}
```

### `scflow/hold_item`

Hold an item. Makes an actor or a route hold an item (inventory, queue, cash or backlog) and returns the record. The domain of the item must be among the domains of the holder. A route holds an item only when something happens to it in transit. A holder holds a given item once under a given name: the name tells apart two stocks of one item, such as available stock and quarantine, and is empty by default. When the holder already holds the item under that name, the existing record is returned.

Flags: writes `held_item`.

Parameters:
- `holder` (reference (name or id) of holder, required): Id or name of the actor or route. Give its name; never give an id you were not given.
- `item` (reference (name or id) of item, required): Id or name of the item. Give its name; never give an id you were not given.
- `name` (string): Name of the held item among those of the same item at the holder, such as `quarantine`; empty when omitted.
- `tags` (list of string): Tags of the record, when the action creates it.

Examples:

```
scflow/hold_item {"holder":"<holder>","item":"<item>"}
scflow/hold_item {"holder":"<holder>","item":"<item>","name":"text","tags":["text"]}
```

### `scflow/release_held_item`

Release a held item. Removes an item from the actor or route that holds it, and returns the id of the removed record. It is refused while a transformation line, a source or a demand uses the record, unless cascade is true, which deletes those lines, sources and demands first. Give the id of the record returned by hold_item.

Flags: destructive; writes `held_item`, `source`, `demand`, `transformation_line`.

Parameters:
- `id` (id of held_item, required): Id of the held-item record to remove.
- `cascade` (boolean): When true, also deletes the transformation lines, the sources and the demands of the record.

Examples:

```
scflow/release_held_item {"id":"<held_item>"}
scflow/release_held_item {"id":"<held_item>","cascade":true}
```

### `scflow/delete_item`

Delete an item. Deletes an item. It is refused while actors or routes hold it, flows carry it or conversions link them, unless cascade is true, which deletes the held records, the flows that carry it and the conversions first, with the transformation lines that use the held records and the notes of every deleted entity.

Flags: destructive; writes `item`, `flow`, `held_item`, `source`, `demand`, `transformation_line`, `conversion`.

Parameters:
- `id` (reference (name or id) of item, required): Id or name of the item to delete. Give its name; never give an id you were not given.
- `cascade` (boolean): When true, also deletes the held records, the flows that carry the item, the conversions, the transformation lines and the notes.

Examples:

```
scflow/delete_item {"id":"<item>"}
scflow/delete_item {"id":"<item>","cascade":true}
```

### `scflow/delete_item_type`

Delete an item type. Deletes an item type. It is refused while items have this type, unless cascade is true, which deletes those items first, each with the cascade of scflow/delete_item.

Flags: destructive; writes `item`, `item_type`, `flow`, `held_item`, `source`, `demand`, `transformation_line`, `conversion`.

Parameters:
- `id` (reference (name or id) of item_type, required): Id or name of the item type to delete. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `cascade` (boolean): When true, also deletes the items of this type with their held records, flows, lines and notes.

Examples:

```
scflow/delete_item_type {"id":"<item_type>"}
scflow/delete_item_type {"id":"<item_type>","cascade":true}
```

### `scflow/create_transformation_type`

Create a transformation type. Creates a transformation type, a kind of operation such as assembly, machining, packaging or inspection, and returns it.

Flags: writes `transformation_type`.

Parameters:
- `name` (text or map language → text, required): Name of the transformation type, a string or a map of language to string.
- `description` (text or map language → text): Markdown description of the transformation type.
- `tags` (list of string): Tags of the transformation type.

Examples:

```
scflow/create_transformation_type {"name":"text"}
scflow/create_transformation_type {"name":"text","description":"text","tags":["text"]}
```

### `scflow/create_transformation`

Create a transformation. Creates a transformation of a given type inside an actor or a route, with no line yet, and returns it. Its name is required and has no default; it is unique among the transformations of the actor or route.

Flags: writes `transformation`.

Parameters:
- `holder` (reference (name or id) of holder, required): Id or name of the actor or route that executes the transformation. Give its name; never give an id you were not given.
- `type` (reference (name or id) of transformation_type, required): Id or name of the transformation type. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `name` (string, required): Name of the transformation, unique among the transformations of the actor or route, such as Assembly.
- `description` (text or map language → text): Markdown description of the transformation.
- `tags` (list of string): Tags of the transformation.

Examples:

```
scflow/create_transformation {"holder":"<holder>","type":"<transformation_type>","name":"text"}
scflow/create_transformation {"holder":"<holder>","type":"<transformation_type>","name":"text","description":"text","tags":["text"]}
```

### `scflow/connect_transformation_line`

Connect a transformation line. Connects a held item to a transformation, as an input (consumed) or an output (produced), and returns the line. The held item is held by the actor or route of the transformation; a transformation of a route may also reference an item held by an actor of one of its stops, when the route loads or unloads what it transforms. When the same line exists, it is returned. Give the id of the held-item record.

Flags: writes `transformation_line`.

Parameters:
- `transformation` (reference (name or id) of transformation, required): Id or name of the transformation. Give a name as short as it stays unambiguous, for example `Assembly`, or `Lyon / Assembly` when two actors or routes have a transformation of that name; never give an id you were not given. An ambiguity error lists the candidates to choose from.
- `held_item` (id of held_item, required): Id of the held-item record, held by the actor or route of the transformation, or by an actor of a stop of its route.
- `role` (consumed | produced, required): Whether the transformation consumes or produces the item.
- `tags` (list of string): Tags of the line, when the action creates it.

Examples:

```
scflow/connect_transformation_line {"transformation":"<transformation>","held_item":"<held_item>","role":"consumed"}
scflow/connect_transformation_line {"transformation":"<transformation>","held_item":"<held_item>","role":"consumed","tags":["text"]}
```

### `scflow/define_process`

Define a process. Creates a named transformation of a given type at an actor or a route, makes it hold the consumed and produced items that it does not hold yet, and attaches a line for each of them, in one step. Every item must be in a domain of the holder. For a route that transforms the item of a stop, connect that held item with scflow/connect_transformation_line. A transformation type that does not exist is created from its name and returned as created_type. Returns the transformation and its lines.

Flags: writes `transformation_type`, `transformation`, `held_item`, `transformation_line`.

Parameters:
- `holder` (reference (name or id) of holder, required): Id or name of the actor or route. Give its name; never give an id you were not given.
- `transformation_type` (string, required): Id or name of the transformation type. Give its name; never give an id you were not given. A name no type has creates that type, so write the name of an existing type exactly as it is.
- `name` (string, required): Name of the transformation, unique among the transformations of the actor or route, such as Assembly.
- `consumed_items` (list of reference (name or id) of item): Items consumed, each an id or a name. Give its name; never give an id you were not given.
- `consumed_names` (list of string): Names of the held items of the consumed items, in the order of consumed_items; an item with no entry, or an empty one, is held with no name.
- `produced_items` (list of reference (name or id) of item): Items produced, each an id or a name. Give its name; never give an id you were not given.
- `produced_names` (list of string): Names of the held items of the produced items, in the order of produced_items; an item with no entry, or an empty one, is held with no name.

Examples:

```
scflow/define_process {"holder":"<holder>","transformation_type":"text","name":"text"}
scflow/define_process {"holder":"<holder>","transformation_type":"text","name":"text","consumed_items":["<item>"],"consumed_names":["text"],"produced_items":["<item>"],"produced_names":["text"]}
```

### `scflow/delete_transformation`

Delete a transformation. Deletes a transformation with its lines and notes, and returns its id. The held items that its lines used are kept. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.

Flags: destructive; writes `transformation`, `transformation_line`.

Parameters:
- `id` (reference (name or id) of transformation, required): Id or name of the transformation to delete. Give a name as short as it stays unambiguous, for example `Assembly`, or `Lyon / Assembly` when two actors or routes have a transformation of that name; never give an id you were not given. An ambiguity error lists the candidates to choose from.
- `cascade` (boolean): Has no effect: the lines and the notes of a transformation are always deleted with it.

Examples:

```
scflow/delete_transformation {"id":"<transformation>"}
scflow/delete_transformation {"id":"<transformation>","cascade":true}
```

### `scflow/delete_transformation_type`

Delete a transformation type. Deletes a transformation type. It is refused while transformations have this type, unless cascade is true, which deletes those transformations first, with their lines and notes.

Flags: destructive; writes `transformation`, `transformation_line`, `transformation_type`.

Parameters:
- `id` (reference (name or id) of transformation_type, required): Id or name of the transformation type to delete. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `cascade` (boolean): When true, also deletes the transformations of this type with their lines and notes.

Examples:

```
scflow/delete_transformation_type {"id":"<transformation_type>"}
scflow/delete_transformation_type {"id":"<transformation_type>","cascade":true}
```

### `scflow/create_conversion`

Create a conversion. Creates a conversion, a shortcut for a transformation of one line consumed and one produced, which turns one held item of an actor or a route into another held item of the same one, and returns it. Give holder, from_item and to_item, or from_held_item and to_held_item, the held items that exist, as a sheet does; the two forms are not mixed. A conversion links two held items: the one of from_item at the holder, found by from_name (empty by default), and the one of to_item, found by to_name; the holder holds afterwards what it did not hold under that name, and the domain of each item must be among the domains of the holder. The two items must be in the same flow domain, and the two held items cannot change afterwards. The same held item twice is refused: to turn an item into itself, such as available stock into quarantine, give a from_name or a to_name that differs. A conversion has no name: its two held items identify it, and the description holds what else there is to say. The description and the tags are optional.

Flags: writes `conversion`, `held_item`.

Parameters:
- `holder` (reference (name or id) of holder): Id or name of the actor or route where the conversion takes place; required with from_item and to_item, unless the held items are given. Give its name; never give an id you were not given.
- `from_item` (reference (name or id) of item): Id or name of the item that is converted; required with holder and to_item, unless the held items are given. Give its name; never give an id you were not given.
- `to_item` (reference (name or id) of item): Id or name of the item that results; it has the domain of from_item; required with holder and from_item, unless the held items are given. Give its name; never give an id you were not given.
- `from_name` (string): Name of the held item that is consumed, such as `available`; empty when omitted.
- `to_name` (string): Name of the held item that is produced, such as `quarantine`; empty when omitted.
- `from_held_item` (id of held_item): Id of the held item that is consumed, in place of holder, from_item and from_name.
- `to_held_item` (id of held_item): Id of the held item that is produced, in place of holder, to_item and to_name.
- `description` (text or map language → text): Markdown description of the conversion.
- `tags` (list of string): Tags of the conversion.

Examples:

```
scflow/create_conversion {}
scflow/create_conversion {"holder":"<holder>","from_item":"<item>","to_item":"<item>","from_name":"text","to_name":"text","from_held_item":"<held_item>","to_held_item":"<held_item>","description":"text","tags":["text"]}
```

### `scflow/update_conversion`

Update a conversion. Changes the description or the tags of a conversion and returns it. Only the given properties change; null clears the description, and tags replaces the whole list. The two held items of a conversion, so its holder and its two items, never change: to change them, delete the conversion and create another.

Flags: writes `conversion`.

Parameters:
- `id` (id of conversion, required): Id of the conversion to update.
- `description` (text or map language → text): New Markdown description; each given language replaces the same language, the others are kept. null removes the description.
- `tags` (list of string): New tags; they replace the current ones.

Examples:

```
scflow/update_conversion {"id":"<conversion>"}
scflow/update_conversion {"id":"<conversion>","description":"text","tags":["text"]}
```

### `scflow/delete_conversion`

Delete a conversion. Deletes a conversion with its notes, and returns its id. The holder, the items and the held items are kept. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.

Flags: destructive; writes `conversion`.

Parameters:
- `id` (id of conversion, required): Id of the conversion to delete.
- `cascade` (boolean): Has no effect: the notes of a conversion are always deleted with it.

Examples:

```
scflow/delete_conversion {"id":"<conversion>"}
scflow/delete_conversion {"id":"<conversion>","cascade":true}
```

### `scflow/add_source`

Add a source to a held item. Declares that an item enters the network at an actor or a route from outside it, with no flow, transformation or conversion behind it, such as what a supplier delivers or the empty packaging a customer ends up with. It returns the source. The holder holds the item afterwards: the action holds it first when it does not, and the domain of the item must be among the domains of the holder. A held item may carry several sources, each added by its own call.

Flags: writes `held_item`, `source`.

Parameters:
- `holder` (reference (name or id) of holder, required): Id or name of the actor or route where the item enters the network. Give its name; never give an id you were not given.
- `item` (reference (name or id) of item, required): Id or name of the item that enters. Give its name; never give an id you were not given.
- `name` (string): Name of the held item among those of the same item at the holder; empty when omitted.
- `description` (text or map language → text): Markdown description of the source.
- `tags` (list of string): Tags of the source.

Examples:

```
scflow/add_source {"holder":"<holder>","item":"<item>"}
scflow/add_source {"holder":"<holder>","item":"<item>","name":"text","description":"text","tags":["text"]}
```

### `scflow/remove_source`

Remove a source. Removes a source with its notes, and returns its id. The held item is kept. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.

Flags: destructive; writes `source`.

Parameters:
- `id` (id of source, required): Id of the source to remove.
- `cascade` (boolean): Has no effect: the notes of a source are always deleted with it.

Examples:

```
scflow/remove_source {"id":"<source>"}
scflow/remove_source {"id":"<source>","cascade":true}
```

### `scflow/add_demand`

Add a demand to a held item. Declares that an item leaves the network at an actor or a route, to outside it, with no flow, transformation or conversion after it, such as what a customer consumes. It returns the demand. The holder holds the item afterwards: the action holds it first when it does not, and the domain of the item must be among the domains of the holder. A held item may carry several demands, each added by its own call.

Flags: writes `held_item`, `demand`.

Parameters:
- `holder` (reference (name or id) of holder, required): Id or name of the actor or route where the item leaves the network. Give its name; never give an id you were not given.
- `item` (reference (name or id) of item, required): Id or name of the item that leaves. Give its name; never give an id you were not given.
- `name` (string): Name of the held item among those of the same item at the holder; empty when omitted.
- `description` (text or map language → text): Markdown description of the demand.
- `tags` (list of string): Tags of the demand.

Examples:

```
scflow/add_demand {"holder":"<holder>","item":"<item>"}
scflow/add_demand {"holder":"<holder>","item":"<item>","name":"text","description":"text","tags":["text"]}
```

### `scflow/remove_demand`

Remove a demand. Removes a demand with its notes, and returns its id. The held item is kept. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.

Flags: destructive; writes `demand`.

Parameters:
- `id` (id of demand, required): Id of the demand to remove.
- `cascade` (boolean): Has no effect: the notes of a demand are always deleted with it.

Examples:

```
scflow/remove_demand {"id":"<demand>"}
scflow/remove_demand {"id":"<demand>","cascade":true}
```

### `scflow/add_note`

Add a note. Adds a Markdown note to an entity of the model (actor, flow, item, scope, type, transformation...) and returns it. The entity is given by its id. A plain string is stored as English text; give a map of language to string for other languages.

Flags: writes `note`.

Parameters:
- `annotated` (id of annotable, required): Id of the entity to annotate, whatever its kind.
- `content` (text or map language → text, required): Markdown text of the note.

Examples:

```
scflow/add_note {"annotated":"<annotable>","content":"text"}
```

### `scflow/update_note`

Update a note. Changes the content of a note and returns it. Each given language replaces the text of the same language, the other languages are kept. The note stays on its entity.

Flags: writes `note`.

Parameters:
- `id` (id of note, required): Id of the note to update.
- `content` (text or map language → text, required): New Markdown text; each given language replaces the same language.

Examples:

```
scflow/update_note {"id":"<note>","content":"text"}
```

### `scflow/remove_note`

Remove a note. Deletes a note and returns its id. The entity it annotated is not changed. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.

Flags: destructive; writes `note`.

Parameters:
- `id` (id of note, required): Id of the note to delete.
- `cascade` (boolean): Has no effect: nothing depends on a note.

Examples:

```
scflow/remove_note {"id":"<note>"}
scflow/remove_note {"id":"<note>","cascade":true}
```

### `scflow/find_notes`

Find the notes of an entity. Lists the notes of an entity, given by its id: [{ id, entity, content }]. An entity without a note gives an empty list. It changes nothing.

Flags: read-only.

Parameters:
- `entity` (id of annotable, required): Id of the entity, whatever its kind.

Examples:

```
scflow/find_notes {"entity":"<annotable>"}
```

### `scflow/add_document_note`

Add a document note. Adds a titled Markdown note about the document as a whole, such as its context or its assumptions, and returns it. It annotates no entity: use scflow/add_note for a note on an entity. The note goes to the given position (1 for the first note), or after the last note when position is omitted; the notes from that position on move one place down. A plain string is stored in the source language of the dataset; give a map of language to string for other languages.

Flags: writes `document_note`.

Parameters:
- `title` (text or map language → text, required): Title of the note.
- `content` (text or map language → text, required): Markdown text of the note.
- `position` (integer): Position of the note, from 1; after the last note when omitted.

Examples:

```
scflow/add_document_note {"title":"text","content":"text"}
scflow/add_document_note {"title":"text","content":"text","position":1}
```

### `scflow/update_document_note`

Update a document note. Changes the title or the content of a document note, or moves it to another position, and returns it. Each given language replaces the text of the same language, the other languages are kept. When it moves, the other notes keep their order.

Flags: writes `document_note`.

Parameters:
- `id` (id of document_note, required): Id of the document note to update.
- `title` (text or map language → text): New title; each given language replaces the same language.
- `content` (text or map language → text): New Markdown text; each given language replaces the same language.
- `position` (integer): New position of the note, from 1, at most the number of notes.

Examples:

```
scflow/update_document_note {"id":"<document_note>"}
scflow/update_document_note {"id":"<document_note>","title":"text","content":"text","position":1}
```

### `scflow/remove_document_note`

Remove a document note. Deletes a document note and returns its id; the following notes move one place up. The cascade parameter is accepted for consistency with the other delete actions and changes nothing.

Flags: destructive; writes `document_note`.

Parameters:
- `id` (id of document_note, required): Id of the document note to delete.
- `cascade` (boolean): Has no effect: nothing depends on a document note.

Examples:

```
scflow/remove_document_note {"id":"<document_note>"}
scflow/remove_document_note {"id":"<document_note>","cascade":true}
```

### `scflow/find_document_notes`

Find the document notes. Lists every note about the document as a whole, sorted by position: [{ id, title, content, position }]. Read them for the context of the document, such as its purpose or its assumptions. It changes nothing.

Flags: read-only.

Examples:

```
scflow/find_document_notes {}
```

### `scflow/add_tags`

Add tags. Appends tags to an entity of the model (actor, flow, item, scope, type, transformation, conversion...) without removing its existing tags, and returns { id, tags }. Tags that the entity already carries are skipped. The entity is given by its id.

Flags: writes `annotable`.

Parameters:
- `entity` (id of annotable, required): Id of the entity to tag, whatever its kind.
- `tags` (list of string, required): Tags to add, at least one.

Examples:

```
scflow/add_tags {"entity":"<annotable>","tags":["text"]}
```

### `scflow/remove_tags`

Remove tags. Removes the given tags from an entity of the model (actor, flow, item, scope, type, transformation, conversion...) and returns { id, tags }. Tags that the entity does not carry are ignored. The entity is given by its id.

Flags: writes `annotable`.

Parameters:
- `entity` (id of annotable, required): Id of the entity to untag, whatever its kind.
- `tags` (list of string, required): Tags to remove, at least one.

Examples:

```
scflow/remove_tags {"entity":"<annotable>","tags":["text"]}
```

### `scflow/inspect_delete_impact`

Inspect the impact of a delete. Lists what deleting the given entities with cascade true would remove besides the entities themselves: actors, routes (those of a deleted route type), scopes (those of a deleted scope type), flows, items, held items, transformations, transformation lines, conversions, sources, demands, stops of routes and notes, with counts. An entity reached from several targets is counted once. It changes nothing.

Flags: read-only.

Parameters:
- `targets` (list of object, required): The entities to delete.

Examples:

```
scflow/inspect_delete_impact {"targets":[{}]}
```

### `scflow/inspect_balance`

Inspect the balance of the held items. Lists the held items that have no entry, no exit, or neither, each with what it lacks and a hint that names how to close it. Each held item is judged on its own. A held item has an entry when a flow reaches it (a bidirectional flow counts both ways), a transformation line produces it, a conversion results in it, or a source is declared on it; it has an exit in the mirror cases, with a demand in place of a source. It is a diagnostic: a network that is not balanced is valid, and nothing is refused or written. Call it after a batch of changes, fix what it reports and quote it in the summary. Give a scope or a holder to judge only its held items; the flows of the whole network are still read.

Flags: read-only.

Parameters:
- `scope` (reference (name or id) of scope): Id or name of a scope: only the held items of the actors it classifies are judged. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `holder` (reference (name or id) of holder): Id or name of an actor or a route: only its held items are judged. Not with scope. Give its name; never give an id you were not given.

Examples:

```
scflow/inspect_balance {}
scflow/inspect_balance {"scope":"<scope>","holder":"<holder>"}
```

### `scflow/inspect_missing_routes`

Inspect the missing routes. Lists the flows between two actors that travel on no route, each with its two actors and its item. It is a diagnostic: such a flow is valid, and nothing is refused or written. Give it a route with scflow/set_flow_route or scflow/create_route_from_flows, or all of them at once with scflow/create_missing_routes. Give a scope or an actor to list only the flows that leave or reach it.

Flags: read-only.

Parameters:
- `scope` (reference (name or id) of scope): Id or name of a scope: only the flows that leave or reach an actor it classifies are listed. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `actor` (reference (name or id) of actor): Id or name of an actor: only the flows that leave or reach it are listed. Not with scope. Give its name; never give an id you were not given.

Examples:

```
scflow/inspect_missing_routes {}
scflow/inspect_missing_routes {"scope":"<scope>","actor":"<actor>"}
```

### `scflow/preview_missing_routes`

Preview the missing routes. Says which routes scflow/create_missing_routes would create for the flows between two actors that travel on no route: routes, one per pair of actors and domain, bidirectional when flows go both ways; reused, the existing routes that serve some of the flows; unresolved, the flows of a domain with no route type. It changes nothing.

Flags: read-only.

Parameters:
- `scope` (reference (name or id) of scope): Id or name of a scope: only the flows that leave or reach an actor it classifies. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `actor` (reference (name or id) of actor): Id or name of an actor: only the flows that leave or reach it. Not with scope. Give its name; never give an id you were not given.
- `route_types` (object): Route type of the new routes of each domain, by id or name; a domain that is not given takes the only route type with that domain.

Examples:

```
scflow/preview_missing_routes {}
scflow/preview_missing_routes {"scope":"<scope>","actor":"<actor>","route_types":{}}
```

### `scflow/create_missing_routes`

Create the missing routes. Gives a route to the flows between two actors that travel on none, in one step. A flow that an existing route serves takes it, and that route is not modified. The others get one new route per pair of actors and domain, with two stops and no times, bidirectional when flows go both ways. Flows of a domain with no route type are left and returned as unresolved. Check the plan first with scflow/preview_missing_routes.

Flags: writes `route`, `route_stop`, `flow`.

Parameters:
- `scope` (reference (name or id) of scope): Id or name of a scope: only the flows that leave or reach an actor it classifies. Give its name; never give an id you were not given. A localized name may be given in any language, but it is written in the source language of the project.
- `actor` (reference (name or id) of actor): Id or name of an actor: only the flows that leave or reach it. Not with scope. Give its name; never give an id you were not given.
- `route_types` (object): Route type of the new routes of each domain, by id or name; a domain that is not given takes the only route type with that domain.

Examples:

```
scflow/create_missing_routes {}
scflow/create_missing_routes {"scope":"<scope>","actor":"<actor>","route_types":{}}
```
