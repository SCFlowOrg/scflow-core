import { flowsWithoutRoute } from "../missing-routes.js";
import { labelOf, withReferences, type Instance } from "./refs.js";
import { type ScflowActionDefinition, refParam } from "./params.js";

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
    "and nothing is refused or written. Give it a route with scflow/set_flow_route or scflow/create_route_from_flows. " +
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
    if (params.scope !== undefined && params.actor !== undefined) {
      throw new Error('give either "scope" or "actor", not both');
    }
    const all = async (schema: string): Promise<Instance[]> => {
      const { after } = await context.runCommand(context.locator, { kind: "query", schema });
      return after as unknown as Instance[];
    };
    const actors = await withReferences(context, "scflow.actor", await all("scflow.actor"));
    const items = await withReferences(context, "scflow.item", await all("scflow.item"));
    const heldItems = await all("scflow.held_item");
    const flows = await all("scflow.flow");

    const missing = new Set(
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
    const listed: MissingRouteFlow[] = [];
    for (const flow of flows) {
      if (!missing.has(flow.id)) continue;
      const from = byId(heldItems, flow.from_held_item);
      const to = byId(heldItems, flow.to_held_item);
      if (only && !only.has(from.holder as string) && !only.has(to.holder as string)) continue;
      listed.push({
        id: flow.id,
        from: labelOf(byId(actors, from.holder)),
        to: labelOf(byId(actors, to.holder)),
        item: labelOf(byId(items, from.item)),
      });
    }
    return { complete: listed.length === 0, flows: listed };
  },
};

/** The actions of the lot missing routes, in catalog order. */
export const MISSING_ROUTE_ACTIONS = [inspectMissingRoutesAction] as const;
