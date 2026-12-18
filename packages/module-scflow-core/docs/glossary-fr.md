# French-English glossary

The code, the specification and the commits are in English. In French, in chat or in talk, a person and an AI assistant use the words below for the terms of the [flow model](spec/flow-model.md), so that both languages name one thing the same way. A definition is a reminder: the specification owns the concept.

## Flow model

| English | French | Definition |
| --- | --- | --- |
| flow network | réseau de flux | The model of a supply chain: actors, flows, items and transformations. |
| actor | acteur | A place where items are held, consumed, produced or queued: a plant, a supplier, a system. |
| item | item | What the network moves and holds, as a family: a product, a message, an invoice. |
| item at actor, held item | item détenu | An item held by one actor, under an optional name; the end of a flow. |
| held item of the owner | item détenu du propriétaire | The held item of the actor that owns an interior, where the outer flows and the inner flows meet. |
| flow | flux | A link from one held item to another that carries the same item. |
| actor type, item type, flow type | type d'acteur, d'item, de flux | The category that gives an entity its business meaning and its flow domains. |
| flow domain | domaine de flux | What a network moves: physical, information, financial or service. |
| transformation | transformation | At an actor, the items consumed and the items produced. |
| conversion | conversion | At an actor, one held item turned into another held item of the same domain; a shortcut for a transformation. |
| source | source | Where a held item enters the network from outside it. |
| demand | demande | Where a held item leaves the network to outside it. |
| balance | bilan | The diagnostic that lists the held items without an entry or without an exit. |
| route | route | How flows travel: ordered stops, a schedule and lead times. |
| route type | type de route | The category of a route: road, sea, air, rail, EDI, payment. |
| stop | arrêt | The place of an actor in the order of a route. |
| leg | tronçon | Two consecutive stops of a route. |
| location | lieu | A geographic place or site where actors operate. |
| note | note | A free-form annotation on one entity. |

## Scopes

| English | French | Definition |
| --- | --- | --- |
| scope | périmètre | A node of the tree that structures the network: inside another scope, or the interior of an actor. |
| global scope | périmètre global | The root of the tree of scopes, created with the dataset and never deleted. |
| scope type | type de périmètre | What a lane stands for: a region, a market, a subsidiary, a partner. |
| interior | intérieur | The scope that holds the actors inside an actor: the lines of a plant. |
| level | niveau | The global scope or an interior, with the scopes it holds at any depth. |

## Use

- A term that is not in the tables stays in English.
- The French word never goes into code, a file name, a schema or a commit: these stay in English.
