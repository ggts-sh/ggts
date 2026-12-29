/**
 * Granular registration for post-stat coordinate transforms, path projection,
 * and adaptive segment tessellation.
 * <CoordTransform> self-registers; registerPolar() also calls this.
 *
 * @lifecycle experimental
 */
import { buildPanelCoordProjector, scalesForCoordExpand } from "../coord-projector.js";

import { createCoordTessellationBudget, projectGeometryBatch } from "./coord-geometry.js";
import { installCoordTransformRuntime } from "./coord-transform-registry.js";

let registered = false;

/** Register post-stat coordinate projection and tessellation. Idempotent. */
export function registerCoordTransform(): void {
  if (registered) return;
  registered = true;
  installCoordTransformRuntime({
    buildPanelCoordProjector,
    scalesForCoordExpand,
    createCoordTessellationBudget,
    projectGeometryBatch,
  });
}
