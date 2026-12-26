/**
 * Resolved target ownership (#1080).
 *
 * One module owns panel-scoped nearest (#787), the per-intent distance policy,
 * and the candidate match that hover / tap / point-select all need. Callers
 * stop each carrying their own `panelAtOrOnly().nearest()` and maxDistance.
 *
 * Does not own hit geometry (core) or the inspect pin lifecycle. Semantic
 * keys stay on the host (`candidateSemanticKeys`). Reducer inspect payloads
 * are built from CandidateMatch / CandidateFacts in inspection/frame.ts.
 */

import type {
  CandidateInspectMode,
  CandidateMatch,
  RenderModel,
  ResolvedCandidateInspectMode,
} from "@ggts-sh/core";

import { panelBoundsFrom, type PanelBounds } from "../scene/geometry.js";
import type { PlotPoint } from "../surface/area-brush.js";

/**
 * Why we are resolving. Selects the distance policy so callers stop each
 * carrying their own maxDistance.
 */
export type TargetIntent = "hover" | "tap" | "point-select";

/**
 * Inspect fields that feed target distance policy.
 * Host: resolved `interactionConfig.inspect` (mode + maxDistance), or the
 * pure-table snapshot already taken for the gesture.
 */
export type TargetInspectPolicy = {
  readonly mode: CandidateInspectMode;
  readonly maxDistance: number;
  readonly unboundedAutoX?: boolean;
} | null;

/** Fallback nearest-candidate radius (plot px) when inspect is disabled. */
export const POINT_SELECT_NEAREST_MAX_DISTANCE_PX = 24;

/** Resolved nearest-search params for one intent. */
export type TargetSearch = {
  readonly mode: CandidateInspectMode;
  readonly maxDistance: number;
  readonly unboundedAutoX?: boolean;
};

/**
 * Intent → nearest search params.
 *
 * | intent       | mode                       | maxDistance                                      |
 * |--------------|----------------------------|--------------------------------------------------|
 * | hover        | inspect.mode               | inspect.maxDistance                              |
 * | tap          | inspect.mode               | inspect.maxDistance                              |
 * | point-select | inspect.mode, else `"auto"` | inspect.maxDistance, else the 24px fallback      |
 *
 * Returns null when hover/tap has no inspect snapshot (nothing to resolve).
 */
export function targetSearch(
  intent: TargetIntent,
  inspect: TargetInspectPolicy,
): TargetSearch | null {
  if (inspect === null) {
    return intent === "point-select"
      ? { mode: "auto", maxDistance: POINT_SELECT_NEAREST_MAX_DISTANCE_PX }
      : null;
  }
  return {
    mode: inspect.mode,
    maxDistance: inspect.maxDistance,
    ...(inspect.unboundedAutoX === true && { unboundedAutoX: true }),
  };
}

/**
 * The one representation of "the thing under the pointer" at resolve time.
 * `match` is the full CandidateMatch so setInspection / semantic-keys keep
 * working without a second store lookup. Panel bounds come from the same
 * viewport panel that scoped the nearest call.
 */
export type ResolvedTarget = {
  readonly epoch: number;
  readonly candidateId: number;
  readonly panelId: string;
  readonly point: PlotPoint;
  readonly mode: ResolvedCandidateInspectMode;
  readonly distance: number;
  readonly match: CandidateMatch;
  readonly panel: PanelBounds & { readonly id: string };
};

export type ResolveTargetInput = {
  readonly model: RenderModel;
  readonly point: PlotPoint;
  readonly intent: TargetIntent;
  /**
   * Inspect policy shared by hover, tap, and point-select. Point-select falls
   * back to auto + 24px when inspect is disabled. Pass the pure-table snapshot
   * when the gesture already captured mode/maxDistance so callers do not
   * re-read live config.
   */
  readonly inspect: TargetInspectPolicy;
  /**
   * Optional explicit search override. When set, skips `targetSearch` and
   * uses these params — for callers that already snapshotted mode/maxDistance
   * onto a pure action payload.
   */
  readonly search?: TargetSearch;
};

/**
 * Panel-scoped nearest for one intent. Sole call site of
 * `panelAtOrOnly().nearest()` for hover / tap / point-select.
 */
export function resolveTarget(input: ResolveTargetInput): ResolvedTarget | null {
  const search = input.search ?? targetSearch(input.intent, input.inspect);
  if (search === null) return null;
  const panel = input.model.viewport.panelAtOrOnly(input.point);
  if (panel === null) return null;
  const match = panel.nearest(input.point, search);
  if (match === null) return null;
  return {
    epoch: match.epoch,
    candidateId: match.id,
    panelId: match.panelId,
    point: { x: match.x, y: match.y },
    mode: match.mode,
    distance: match.distance,
    match,
    panel: { id: panel.id, ...panelBoundsFrom(panel.bounds) },
  };
}
