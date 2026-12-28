import type { ActionAccess, ScflowActionDefinition } from "./params.js";
import { ACTOR_ACTIONS } from "./actors.js";
import { BALANCE_ACTIONS } from "./balance.js";
import { BOUNDARY_ACTIONS } from "./boundaries.js";
import { CONVERSION_ACTIONS } from "./conversions.js";
import { FLOW_ACTIONS } from "./flows.js";
import { INSPECT_ACTIONS } from "./inspect.js";
import { ITEM_ACTIONS } from "./items.js";
import { MISSING_ROUTE_ACTIONS } from "./missing-routes.js";
import { ROUTE_ACTIONS } from "./routes.js";
import { NOTE_ACTIONS } from "./notes.js";
import { DOCUMENT_NOTE_ACTIONS } from "./document-notes.js";
import { TAG_ACTIONS } from "./tags.js";
import { TRANSFORMATION_ACTIONS } from "./transformations.js";

/** Any model action of the package, whatever its parameters and its result. */
export type ScflowAction = ScflowActionDefinition<any, any>;

/**
 * The model actions of `module-scflow-core`, in catalog order (topic `scflow/actions`).
 *
 * The package exports them as data. Their bodies reach an environment through
 * the bundle of the module (`src/module.ts`), and their declarations through
 * `module.yaml`, which a test keeps in agreement.
 */
export const ACTIONS: readonly ScflowAction[] = [
  ...ACTOR_ACTIONS,
  ...FLOW_ACTIONS,
  ...ROUTE_ACTIONS,
  ...ITEM_ACTIONS,
  ...TRANSFORMATION_ACTIONS,
  ...CONVERSION_ACTIONS,
  ...BOUNDARY_ACTIONS,
  ...NOTE_ACTIONS,
  ...DOCUMENT_NOTE_ACTIONS,
  ...TAG_ACTIONS,
  ...INSPECT_ACTIONS,
  ...BALANCE_ACTIONS,
  ...MISSING_ROUTE_ACTIONS,
];

/**
 * The body of each action, by its name: the part of its id after the slash, in
 * the form `defineModule` of `@scfloworg/module` takes: the context, then the parameters.
 */
export const ACTION_BODIES: Record<string, (context: ActionAccess, params: unknown) => unknown> = Object.fromEntries(
  ACTIONS.map((action) => [
    action.id.slice(action.id.indexOf("/") + 1),
    (context: ActionAccess, params: unknown) => action.run(params, context),
  ]),
);

export type {
  ActorSummary,
  ActorTypeSummary,
  CreateActorParams,
  CreateActorTypeParams,
  CreateScopeParams,
  CreateScopeTypeParams,
  DeleteActorParams,
  DeleteActorTypeParams,
  DeleteScopeParams,
  DeleteScopeTypeParams,
  ScopeSummary,
  ScopeTypeSummary,
  UpdateActorParams,
  UpdateScopeParams,
} from "./actors.js";
export type { InspectBalanceParams, InspectBalanceResult, OpenHeldItemSummary } from "./balance.js";
export type {
  AddDemandParams,
  AddSourceParams,
  BoundarySummary,
  RemoveDemandParams,
  RemoveSourceParams,
} from "./boundaries.js";
export type {
  ConversionSummary,
  CreateConversionParams,
  DeleteConversionParams,
  UpdateConversionParams,
} from "./conversions.js";
export type {
  InspectMissingRoutesParams,
  InspectMissingRoutesResult,
  MissingRouteFlow,
  MissingRoutesParams,
  MissingRoutesResult,
} from "./missing-routes.js";
export type {
  CreateFlowParams,
  CreateFlowTypeParams,
  DeleteFlowParams,
  DeleteFlowTypeParams,
  FlowSummary,
  FlowTypeSummary,
  UpdateFlowParams,
  UpdatedFlowSummary,
} from "./flows.js";
export type { DeleteImpactResult, DeleteTargetSchema, InspectDeleteImpactParams } from "./inspect.js";
export type {
  CreateItemParams,
  CreateItemTypeParams,
  DeleteItemParams,
  DeleteItemTypeParams,
  HeldItemSummary,
  HoldItemParams,
  ItemSummary,
  ItemTypeSummary,
  ReleaseHeldItemParams,
  UpdateItemParams,
} from "./items.js";
export type {
  AddRouteStopParams,
  CreateRouteFromFlowsParams,
  CreateRouteParams,
  CreateRouteTypeParams,
  DeleteRouteParams,
  DeleteRouteTypeParams,
  InspectRouteParams,
  InspectRouteResult,
  RouteFlowLeadTime,
  RouteStopSummary,
  RouteSummary,
  RouteTypeSummary,
  RemoveRouteStopParams,
  SetFlowRouteParams,
  UpdateRouteParams,
  UpdateRouteStopParams,
} from "./routes.js";
export type {
  AddNoteParams,
  FindNotesParams,
  NoteSummary,
  RemoveNoteParams,
  UpdateNoteParams,
} from "./notes.js";
export type {
  AddDocumentNoteParams,
  DocumentNoteSummary,
  RemoveDocumentNoteParams,
  UpdateDocumentNoteParams,
} from "./document-notes.js";
export type { AddTagsParams, RemoveTagsParams, TaggedSummary } from "./tags.js";
export type {
  ConnectTransformationLineParams,
  CreateTransformationParams,
  CreateTransformationTypeParams,
  DefineProcessParams,
  DefinedProcess,
  DeleteTransformationParams,
  DeleteTransformationTypeParams,
  TransformationLineSummary,
  TransformationSummary,
  TransformationTypeSummary,
} from "./transformations.js";
