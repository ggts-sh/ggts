/**
 * Optional post-stat coordinate transform runtime, installed by
 * registerCoordTransform()/registerPolar()/registerBasic()/registerAll()
 * or <CoordTransform>/<CoordPolar>/<CoordRadial> shells.
 */
import type { buildPanelCoordProjector, scalesForCoordExpand } from "../coord-projector.js";

import type { createCoordTessellationBudget, projectGeometryBatch } from "./coord-geometry.js";
import { PipelineError } from "./types.js";

export interface CoordTransformRuntime {
  buildPanelCoordProjector: typeof buildPanelCoordProjector;
  scalesForCoordExpand: typeof scalesForCoordExpand;
  createCoordTessellationBudget: typeof createCoordTessellationBudget;
  projectGeometryBatch: typeof projectGeometryBatch;
}

let runtime: CoordTransformRuntime | null = null;

export function installCoordTransformRuntime(next: CoordTransformRuntime): void {
  runtime = next;
}

export function getCoordTransformRuntime(): CoordTransformRuntime | null {
  return runtime;
}

export function requireCoordTransformRuntime(): CoordTransformRuntime {
  if (runtime === null) {
    throw new PipelineError(
      "unsupported-param",
      "/coord",
      "Coordinate transform projection is not registered in this build. Call registerCoordTransform() from @ggts-sh/core/headless/register at startup, call registerBasic() / registerAll() from @ggts-sh/core, or render <CoordTransform> (Svelte).",
    );
  }
  return runtime;
}
