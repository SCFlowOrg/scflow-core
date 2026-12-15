/**
 * The balance of held items, `docs/spec/implementation.md`, Balance Of Held Items.
 *
 * A held item needs an entry and an exit: a flow, a transformation line, a conversion, or a
 * source or a demand at the boundary of the network. The functions here are pure: they read plain
 * records and write nothing.
 */

/** A held item, an `item_at_actor` record. */
export interface BalanceHeldItem {
  id: string;
  actor: string;
  item: string;
}

/** A flow, reduced to what the balance reads. A flow without an item carries nothing to count. */
export interface BalanceFlow {
  source: string;
  destination: string;
  item?: string | null;
  bidirectional?: boolean;
}

/** A transformation line: the held item it consumes or produces. */
export interface BalanceLine {
  held_item: string;
  role: string;
}

/** A conversion at an actor. */
export interface BalanceConversion {
  actor: string;
  from_item: string;
  to_item: string;
}

/** A source or a demand, which stands on one held item. */
export interface BalanceBoundary {
  held_item: string;
}

/** What the balance reads: the network as plain records, keyed by the ids of its instances. */
export interface BalanceNetwork {
  heldItems: readonly BalanceHeldItem[];
  flows: readonly BalanceFlow[];
  lines: readonly BalanceLine[];
  conversions: readonly BalanceConversion[];
  sources: readonly BalanceBoundary[];
  demands: readonly BalanceBoundary[];
}

/** What an open held item lacks. */
export type Lack = "entry" | "exit";

/** A held item without an entry, or without an exit. */
export interface OpenHeldItem {
  id: string;
  actor: string;
  item: string;
  /** `entry` before `exit`. */
  missing: Lack[];
}

/**
 * Lists the held items that have no entry, no exit, or neither, in the order of `network.heldItems`.
 *
 * The whole network is read, so a flow that leaves a restricted actor still counts.
 *
 * @param network The held items and everything that can give one an entry or an exit.
 * @param options `actors`: the ids of the actors whose held items are judged; every actor when absent.
 */
export function balanceOf(network: BalanceNetwork, options: { actors?: ReadonlySet<string> } = {}): OpenHeldItem[] {
  const entries = new Set<string>();
  const exits = new Set<string>();
  const key = (actor: string, item: string) => `${actor}\u0000${item}`;

  for (const flow of network.flows) {
    if (!flow.item) continue;
    exits.add(key(flow.source, flow.item));
    entries.add(key(flow.destination, flow.item));
    if (flow.bidirectional === true) {
      entries.add(key(flow.source, flow.item));
      exits.add(key(flow.destination, flow.item));
    }
  }
  for (const conversion of network.conversions) {
    exits.add(key(conversion.actor, conversion.from_item));
    entries.add(key(conversion.actor, conversion.to_item));
  }

  const byId = new Map(network.heldItems.map((held) => [held.id, held]));
  const add = (target: Set<string>, heldId: string) => {
    const held = byId.get(heldId);
    if (held) target.add(key(held.actor, held.item));
  };
  for (const line of network.lines) add(line.role === "produced" ? entries : exits, line.held_item);
  for (const source of network.sources) add(entries, source.held_item);
  for (const demand of network.demands) add(exits, demand.held_item);

  const open: OpenHeldItem[] = [];
  for (const held of network.heldItems) {
    if (options.actors && !options.actors.has(held.actor)) continue;
    const missing: Lack[] = [];
    if (!entries.has(key(held.actor, held.item))) missing.push("entry");
    if (!exits.has(key(held.actor, held.item))) missing.push("exit");
    if (missing.length > 0) open.push({ id: held.id, actor: held.actor, item: held.item, missing });
  }
  return open;
}

/**
 * Says in words what would close an open held item, naming the actions of the module, so that a
 * person or an assistant knows what to do next.
 */
export function hintFor(missing: readonly Lack[]): string {
  const entry =
    "nothing brings it in: add a flow that carries it to the actor, a transformation line that produces it or a conversion that results in it, " +
    "or declare a source with scflow/add_source";
  const exit =
    "nothing takes it out: add a flow that carries it from the actor, a transformation line that consumes it or a conversion that starts from it, " +
    "or declare a demand with scflow/add_demand";
  return missing.length === 2 ? `${entry}; ${exit}` : missing[0] === "entry" ? entry : exit;
}
