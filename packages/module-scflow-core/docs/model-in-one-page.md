# The model in one page

A supply chain flow model is a map of how a supply chain works. It answers four questions: **who** is in the network, **what** moves or is held, **how** it moves, and **at which level of detail** you look at it. This page gives the whole model with one example, a plant that supplies a customer through a warehouse. Nothing here needs the application: it is the vocabulary the application shows.

## Actors, items and flows

```text
 Supplier ──── Component ────▶ Plant ──── Finished product ────▶ Warehouse ──── Finished product ────▶ Customer
```

- An **actor** is a place where things are held, consumed, produced or queued: a supplier, a plant, a warehouse, a customer, but also an ERP system, a bank or a service provider.
- An **item** is what the network moves and holds, as a family: a component, a finished product, an order, an invoice, an hour of maintenance. It is never one reference of the catalogue.
- A **flow** carries one item from one actor to another: a delivery, a transfer, a payment.

An actor that holds an item has a **held item**, the stock of that item at that actor: the components at the plant, the finished products at the warehouse. A flow always leaves one held item and reaches another, which is why a map can say where stock sits.

## Four kinds of flows on one map

A supply chain moves more than goods. The model treats four **flow domains** the same way, so that supply chain, operations, IT, finance and service teams read one map.

| Domain | What moves | What is held | In the example |
| --- | --- | --- | --- |
| Physical | Products, materials | Inventory | The components and the finished products |
| Information | Orders, messages, data | Waiting queues | The order from the customer to the warehouse |
| Financial | Money | Cash, working capital | The payment from the customer to the plant |
| Service | Service units | Backlog | The installation done at the customer |

An item has exactly one domain. A flow takes the domain of the item it carries, so an order and the delivery it triggers sit on the same map, in two domains.

## Transformations

A **transformation** says what an actor makes: the items it consumes and the items it produces. The plant consumes components and produces finished products. A transformation works in any domain, so it also describes a service built on products: spare parts and technician hours consumed, a repair produced. A **conversion** is the short form, one item turned into another.

Transformations are what connect the flows that reach an actor to the flows that leave it.

## Types

Every actor, item and flow has a **type** that gives it its business meaning: Plant, Customer, Finished product, Order. The types come from shared libraries, one base library for each domain. A sector or a company adds its own types without changing the model. Types make maps comparable from one project to another.

## Levels

A network is read at several levels. The plant is one box on the map of the whole network. Open it, and its **interior** is a finer network of its own: the production lines, the storage areas. An actor holds the detail inside itself, and the stock of the actor is where the two levels meet. Inside a level, **scopes** group actors into lanes, such as sourcing, production or distribution, each readable on its own.

A flow stays within its level. To follow a product from a supplier to a production line, it enters the plant on the outer level and reaches the line on the inner one.

## Where the network begins and ends

Each held item needs a way in and a way out. A **source** says that an item enters the network from outside, such as what a supplier delivers. A **demand** says that an item leaves it, such as what the customer consumes. The **balance** lists the held items that lack an entry or an exit, which usually shows what is missing from the map.

## Going further

- Where an actor stands: an actor can be placed at a **location**, a site or a city with coordinates.
- How flows travel: a **route** gives the ordered stops, the schedule and the lead times of the flows it serves.
- Everything else is added only where a project needs it, such as risk, carbon or working capital, attached to actors, flows and items without changing the model above.

The precise rules of each concept are in [[scflow/concepts]].
