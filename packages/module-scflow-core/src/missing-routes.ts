/**
 * The missing routes, `docs/spec/implementation.md`, Missing Routes.
 *
 * A flow between two actors needs a route; one without is valid and reported. The function is pure:
 * it reads plain records and writes nothing.
 */

import { leadTimeOnRoute, type StopInput } from "./routes.js";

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

/** What {@link planMissingRoutes} reads: the flows that have no route, and the routes that exist. */
export interface MissingRouteInput {
  /** Flows between two actors without a route; `domain` is that of their item. */
  flows: readonly { id: string; source: string; destination: string; domain: string; bidirectional: boolean }[];
  routes: readonly { id: string; name: string; domains: readonly string[]; bidirectional: boolean; stops: readonly StopInput[] }[];
}

/** The routes to create and to reuse for the flows without a route. */
export interface MissingRoutePlan {
  /** New routes of two stops, from `source` to `destination`. */
  routes: { source: string; destination: string; domain: string; route_type: string; bidirectional: boolean; flows: string[] }[];
  /** Existing routes that serve some of the flows, by id. */
  reused: { route: string; flows: string[] }[];
  /** Flows of a domain that has no route type. */
  unresolved: { source: string; destination: string; domain: string; flows: string[] }[];
}

/**
 * Says how to give a route to the flows without one (`docs/spec/implementation.md`, Missing Routes):
 * an existing route that serves a flow, else one new route per pair of actors and domain.
 *
 * @param network The flows without a route and the existing routes.
 * @param routeTypes The route type of the new routes of each domain.
 */
export function planMissingRoutes(network: MissingRouteInput, routeTypes: Readonly<Record<string, string | undefined>>): MissingRoutePlan {
  const candidates = [...network.routes].sort((a, b) => a.stops.length - b.stops.length || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const reused = new Map<string, string[]>();
  const groups = new Map<string, MissingRoutePlan["unresolved"][number] & { bidirectional: boolean }>();

  for (const flow of network.flows) {
    const { source, destination, domain } = flow;
    const route = candidates.find(
      (r) =>
        r.domains.includes(domain) &&
        leadTimeOnRoute(r.stops, source, destination, r.bidirectional) !== undefined &&
        (!flow.bidirectional || leadTimeOnRoute(r.stops, destination, source, r.bidirectional) !== undefined),
    );
    if (route) {
      reused.set(route.id, [...(reused.get(route.id) ?? []), flow.id]);
      continue;
    }
    const key = JSON.stringify([...[source, destination].sort(), domain]);
    const group = groups.get(key) ?? { source, destination, domain, flows: [], bidirectional: false };
    group.flows.push(flow.id);
    group.bidirectional ||= flow.bidirectional || source !== group.source;
    groups.set(key, group);
  }

  const plan: MissingRoutePlan = { routes: [], reused: [...reused].map(([route, flows]) => ({ route, flows })), unresolved: [] };
  for (const { source, destination, domain, flows, bidirectional } of groups.values()) {
    const route_type = routeTypes[domain];
    if (route_type === undefined) plan.unresolved.push({ source, destination, domain, flows });
    else plan.routes.push({ source, destination, domain, route_type, bidirectional, flows });
  }
  return plan;
}
