import { flowsWithoutRoute, planMissingRoutes } from "../missing-routes.js";
import { labelOf, withReferences, type Instance } from "./refs.js";
import { type ActionAccess, FLOW_DOMAINS, type ParamProperty, type ScflowActionDefinition, refParam } from "./params.js";
import { addRouteStop, checkRouteServesFlows, createRoute, stopsOf } from "./routes.js";

/** Parameters of `scflow/inspect_missing_routes`. */
export interface InspectMissingRoutesParams {
  scope?: string;
  actor?: string;
}

/** A flow between two actors without a route. */
export interface MissingRouteFlow {
  id: string;
  /** The reference of the actor the flow leaves. */
  from: string;
  /** The reference of the actor the flow reaches. */
  to: string;
  /** The reference of the item. */
  item: string;
}

/** The result of `scflow/inspect_missing_routes`. */
export interface InspectMissingRoutesResult {
  /** True when no flow is listed. */
  complete: boolean;
  flows: MissingRouteFlow[];
}

/** Lists the flows between two actors without a route; see `scflow/inspect_missing_routes` in the topic `scflow/actions`. */
export const inspectMissingRoutesAction: ScflowActionDefinition<InspectMissingRoutesParams, InspectMissingRoutesResult> = {
  id: "scflow/inspect_missing_routes",
  writes: [],
  kind: "read",
  title: "Inspect the missing routes",
  description:
    "Lists the flows between two actors that travel on no route, each with its two actors and its item. It is a diagnostic: such a flow is valid, " +
    "and nothing is refused or written. Give it a route with scflow/set_flow_route or scflow/create_route_from_flows, or all of them at once with " +
    "scflow/create_missing_routes. " +
    "Give a scope or an actor to list only the flows that leave or reach it.",
  parameters: {
    type: "object",
    properties: {
      scope: refParam("scope", "Id or name of a scope: only the flows that leave or reach an actor it classifies are listed."),
      actor: refParam("actor", "Id or name of an actor: only the flows that leave or reach it are listed. Not with scope."),
    },
    additionalProperties: false,
  },
  async run(params, context) {
    const { missing } = await readMissing(params, context);
    const listed = missing.map(({ id, from, to, item }) => ({ id, from, to, item }));
    return { complete: listed.length === 0, flows: listed };
  },
};

/** Parameters of `scflow/preview_missing_routes` and `scflow/create_missing_routes`. */
export interface MissingRoutesParams {
  scope?: string;
  actor?: string;
  /** The route type of the new routes of each domain, by id or name. */
  route_types?: Partial<Record<string, string>>;
}

/** The routes that the missing routes make or would make; `from`, `to` are the references of actors. */
export interface MissingRoutesResult {
  routes: { id?: string; name: string; route_type: string; domain: string; from: string; to: string; bidirectional: boolean; flows: string[] }[];
  reused: { route: string; flows: string[] }[];
  unresolved: { from: string; to: string; domain: string; flows: string[] }[];
}

const MISSING_ROUTES_PARAMETERS = {
  type: "object" as const,
  properties: {
    scope: refParam("scope", "Id or name of a scope: only the flows that leave or reach an actor it classifies."),
    actor: refParam("actor", "Id or name of an actor: only the flows that leave or reach it. Not with scope."),
    route_types: {
      type: "object",
      properties: Object.fromEntries(FLOW_DOMAINS.map((domain) => [domain, { type: "string", minLength: 1 }])),
      additionalProperties: false,
      description: "Route type of the new routes of each domain, by id or name; a domain that is not given takes the only route type with that domain.",
    } as ParamProperty,
  },
  additionalProperties: false,
};

/** Previews the routes of the flows without one; see `scflow/preview_missing_routes` in the topic `scflow/actions`. */
export const previewMissingRoutesAction: ScflowActionDefinition<MissingRoutesParams, MissingRoutesResult> = {
  id: "scflow/preview_missing_routes",
  writes: [],
  kind: "read",
  title: "Preview the missing routes",
  description:
    "Says which routes scflow/create_missing_routes would create for the flows between two actors that travel on no route: routes, " +
    "one per pair of actors and domain, bidirectional when flows go both ways; reused, the existing routes that serve some of the " +
    "flows; unresolved, the flows of a domain with no route type. It changes nothing.",
  parameters: MISSING_ROUTES_PARAMETERS,
  async run(params, context) {
    return planRoutes(params, context);
  },
};

/** Creates the routes of the flows without one; see `scflow/create_missing_routes` in the topic `scflow/actions`. */
export const createMissingRoutesAction: ScflowActionDefinition<MissingRoutesParams, MissingRoutesResult> = {
  id: "scflow/create_missing_routes",
  writes: ["route", "route_stop", "flow"],
  title: "Create the missing routes",
  description:
    "Gives a route to the flows between two actors that travel on none, in one step. A flow that an existing route serves takes it, " +
    "and that route is not modified. The others get one new route per pair of actors and domain, with two stops and no times, " +
    "bidirectional when flows go both ways. Flows of a domain with no route type are left and returned as unresolved. Check the plan " +
    "first with scflow/preview_missing_routes.",
  parameters: MISSING_ROUTES_PARAMETERS,
  async run(params, context) {
    const result = await planRoutes(params, context);
    const assign = async (routeId: string, flows: readonly string[]) => {
      for (const id of flows) {
        await context.runCommand(context.locator, { kind: "update", schema: "scflow.flow", filters: { id }, input: { route: routeId } });
      }
      await checkRouteServesFlows(context, routeId, flows);
    };
    for (const { route, flows } of result.reused) await assign(route, flows);
    const actors = await withReferences(context, "scflow.actor", await all(context, "scflow.actor"));
    const actorId = (label: string) => (actors.find((actor) => labelOf(actor) === label) as Instance).id;
    for (const planned of result.routes) {
      const route = await createRoute(context, { name: planned.name, route_type: planned.route_type, bidirectional: planned.bidirectional });
      await addRouteStop(context, { route: route.id, actor: actorId(planned.from) });
      await addRouteStop(context, { route: route.id, actor: actorId(planned.to) });
      await assign(route.id, planned.flows);
      planned.id = route.id;
    }
    return result;
  },
};

async function all(context: ActionAccess, schema: string): Promise<Instance[]> {
  const { after } = await context.runCommand(context.locator, { kind: "query", schema });
  return after as unknown as Instance[];
}

/** The flows without a route that `params` keeps, with their ends by id and by reference. */
async function readMissing(params: InspectMissingRoutesParams, context: ActionAccess) {
  if (params.scope !== undefined && params.actor !== undefined) {
    throw new Error('give either "scope" or "actor", not both');
  }
  const actors = await withReferences(context, "scflow.actor", await all(context, "scflow.actor"));
  const items = await withReferences(context, "scflow.item", await all(context, "scflow.item"));
  const heldItems = await all(context, "scflow.held_item");
  const flows = await all(context, "scflow.flow");

  const ids = new Set(
    flowsWithoutRoute({
      heldItems: heldItems.map((held) => ({ id: held.id, holder: held.holder as string })),
      flows: flows.map((flow) => ({
        id: flow.id,
        from_held_item: flow.from_held_item as string,
        to_held_item: flow.to_held_item as string,
        route: flow.route as string | null | undefined,
      })),
    }),
  );
  const only =
    params.actor !== undefined
      ? new Set([params.actor])
      : params.scope !== undefined
        ? new Set(actors.filter((actor) => actor.scope === params.scope).map((actor) => actor.id))
        : undefined;

  const byId = (instances: Instance[], id: unknown) => instances.find((instance) => instance.id === id) as Instance;
  const missing = [];
  for (const flow of flows) {
    if (!ids.has(flow.id)) continue;
    const from = byId(heldItems, flow.from_held_item);
    const to = byId(heldItems, flow.to_held_item);
    if (only && !only.has(from.holder as string) && !only.has(to.holder as string)) continue;
    const item = byId(items, from.item);
    missing.push({
      id: flow.id,
      from: labelOf(byId(actors, from.holder)),
      to: labelOf(byId(actors, to.holder)),
      item: labelOf(item),
      source: from.holder as string,
      destination: to.holder as string,
      itemType: item.type as string,
      bidirectional: flow.bidirectional === true,
    });
  }
  return { missing, actors };
}

/** The plan of the missing routes, with the names of the routes to create. */
async function planRoutes(params: MissingRoutesParams, context: ActionAccess): Promise<MissingRoutesResult> {
  const { missing, actors } = await readMissing(params, context);
  const routeTypes = await withReferences(context, "scflow.route_type", await all(context, "scflow.route_type"));
  const itemTypes = await all(context, "scflow.item_type");
  const chosen: Record<string, string | undefined> = {};
  for (const domain of FLOW_DOMAINS) {
    const given = params.route_types?.[domain];
    const fitting = routeTypes.filter((type) => (type.domains as string[]).includes(domain));
    if (given === undefined) {
      chosen[domain] = fitting.length === 1 ? fitting[0].id : undefined;
      continue;
    }
    const id = await context.resolveReference("scflow.route_type", given);
    if (!fitting.some((type) => type.id === id)) throw new Error(`route type "${given}" does not have the domain "${domain}"`);
    chosen[domain] = id;
  }

  const routes = await all(context, "scflow.route");
  const existing = [];
  for (const route of routes) {
    existing.push({
      id: route.id,
      name: route.name as string,
      domains: routeTypes.find((type) => type.id === route.route_type)?.domains as string[],
      bidirectional: route.bidirectional === true,
      stops: (await stopsOf(context, route.id)).map((stop) => ({
        actor: stop.actor as string,
        time: (stop.time as string) || null,
        reverse_time: (stop.reverse_time as string) || null,
      })),
    });
  }
  const plan = planMissingRoutes(
    {
      flows: missing.map((flow) => ({ ...flow, domain: itemTypes.find((type) => type.id === flow.itemType)?.domain as string })),
      routes: existing,
    },
    chosen,
  );

  const label = (id: string) => labelOf(actors.find((actor) => actor.id === id) as Instance);
  const name = (id: string) => actors.find((actor) => actor.id === id)?.name as string;
  // The names of actors and routes are unique together.
  const taken = new Set([...actors, ...routes].map((holder) => holder.name as string));
  const free = (base: string) => {
    let candidate = base;
    for (let n = 2; taken.has(candidate); n += 1) candidate = `${base} ${n}`;
    taken.add(candidate);
    return candidate;
  };
  return {
    routes: plan.routes.map(({ source, destination, domain, route_type, bidirectional, flows }) => ({
      name: free(`${name(source)} – ${name(destination)} (${labelOf(routeTypes.find((type) => type.id === route_type) as Instance)})`),
      route_type,
      domain,
      from: label(source),
      to: label(destination),
      bidirectional,
      flows,
    })),
    reused: plan.reused,
    unresolved: plan.unresolved.map(({ source, destination, domain, flows }) => ({ from: label(source), to: label(destination), domain, flows })),
  };
}

/** The actions of the lot missing routes, in catalog order. */
export const MISSING_ROUTE_ACTIONS = [inspectMissingRoutesAction, previewMissingRoutesAction, createMissingRoutesAction] as const;
