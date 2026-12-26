/**
 * The missing routes, `docs/spec/implementation.md`, Missing Routes.
 *
 * A flow between two actors needs a route; one without is valid and reported. The function is pure:
 * it reads plain records and writes nothing.
 */

/** What the diagnostic reads: the held items and the flows as plain records. */
export interface MissingRouteNetwork {
  heldItems: readonly { id: string; holder: string }[];
  flows: readonly { id: string; from_held_item: string; to_held_item: string; route?: string | null }[];
}

/**
 * The ids of the flows with no route whose two ends are held by two different holders, in the order
 * of `network.flows`. A flow with an end held by a route always travels on it, so both holders of a
 * listed flow are actors.
 */
export function flowsWithoutRoute(network: MissingRouteNetwork): string[] {
  const holders = new Map(network.heldItems.map((held) => [held.id, held.holder]));
  return network.flows
    .filter((flow) => !flow.route && holders.get(flow.from_held_item) !== holders.get(flow.to_held_item))
    .map((flow) => flow.id);
}
