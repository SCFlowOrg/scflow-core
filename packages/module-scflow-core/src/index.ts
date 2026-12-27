import { SCALAR_TYPES, SCHEMA_LIST } from "./schemas.generated.js";

export { createActor } from "./actors.js";
export { createConversion, createConversionBetween } from "./conversions.js";
export type { CreateConversionInput, CreateConversionBetweenInput } from "./conversions.js";
export type { CreateActorInput } from "./actors.js";
export { createFlow, createFlowBetween, getCommonFlowDomains } from "./flows.js";
export type { CreateFlowInput, FlowEndsInput } from "./flows.js";
export { addDurations, DURATION_PATTERN, leadTimeOnRoute } from "./routes.js";
export type { NamedStops, RoutePath, StopInput } from "./routes.js";
export { balanceOf, hintFor } from "./balance.js";
export { flowsWithoutRoute, planMissingRoutes } from "./missing-routes.js";
export type { MissingRouteInput, MissingRouteNetwork, MissingRoutePlan } from "./missing-routes.js";
export type {
  BalanceBoundary,
  BalanceConversion,
  BalanceFlow,
  BalanceHeldItem,
  BalanceLine,
  BalanceNetwork,
  Lack,
  OpenHeldItem,
} from "./balance.js";
export { ACTIONS } from "./actions/index.js";
export type {
  AddDemandParams,
  AddSourceParams,
  BoundarySummary,
  RemoveDemandParams,
  RemoveSourceParams,
  InspectBalanceParams,
  InspectBalanceResult,
  OpenHeldItemSummary,
  InspectMissingRoutesParams,
  InspectMissingRoutesResult,
  MissingRouteFlow,
  MissingRoutesParams,
  MissingRoutesResult,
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
  ActorSummary,
  ActorTypeSummary,
  AddNoteParams,
  ConnectTransformationLineParams,
  ConversionSummary,
  CreateActorParams,
  CreateActorTypeParams,
  CreateConversionParams,
  CreateFlowParams,
  CreateFlowTypeParams,
  CreateItemParams,
  CreateItemTypeParams,
  CreateScopeParams,
  CreateScopeTypeParams,
  CreateTransformationParams,
  CreateTransformationTypeParams,
  DefineProcessParams,
  DefinedProcess,
  DeleteActorParams,
  DeleteActorTypeParams,
  DeleteConversionParams,
  DeleteFlowParams,
  DeleteFlowTypeParams,
  DeleteImpactResult,
  DeleteItemParams,
  DeleteItemTypeParams,
  DeleteScopeParams,
  DeleteScopeTypeParams,
  DeleteTargetSchema,
  DeleteTransformationParams,
  DeleteTransformationTypeParams,
  FindNotesParams,
  FlowSummary,
  FlowTypeSummary,
  HeldItemSummary,
  HoldItemParams,
  InspectDeleteImpactParams,
  ItemSummary,
  ItemTypeSummary,
  NoteSummary,
  ReleaseHeldItemParams,
  RemoveNoteParams,
  ScflowAction,
  ScopeSummary,
  ScopeTypeSummary,
  TransformationLineSummary,
  TransformationSummary,
  TransformationTypeSummary,
  UpdateActorParams,
  UpdateScopeParams,
  UpdateConversionParams,
  UpdateItemParams,
  UpdateNoteParams,
} from "./actions/index.js";

/**
 * The SCFLOW scalar types and schemas, compiled from the manifest `module.yaml`.
 * Structurally a `SchemaPackage` of core-plugin, without importing it.
 */
export const SCHEMAS: {
  scalar_types: Record<string, unknown>[];
  schemas: Record<string, unknown>[];
} = {
  scalar_types: SCALAR_TYPES,
  schemas: SCHEMA_LIST,
};
