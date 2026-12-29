/**
 * Granular registration for polar/radial coordinate projection, annular sector
 * geometry, and radial scale remapping. Also registers post-stat coordinate
 * projection/tessellation via registerCoordTransform().
 * <CoordPolar>/<CoordRadial> self-register.
 *
 * @lifecycle experimental
 */
import { buildPolarProjector, polarProjectPanelPoint, polarUnproject } from "../coord-polar.js";

import { projectPolarGeometryBatches } from "./coord-polar-geometry.js";
import { radialPanelAspect, remapRadialPanelScales } from "./coord-polar-scales.js";
import { installPolarRuntime } from "./polar-registry.js";
import { registerCoordTransform } from "./register-coord-transform.js";

let registered = false;

/** Register polar/radial coordinate projection and tessellation. Idempotent. */
export function registerPolar(): void {
  if (registered) return;
  registered = true;
  registerCoordTransform();
  installPolarRuntime({
    buildPolarProjector,
    polarProjectPanelPoint,
    polarUnproject,
    projectPolarGeometryBatches,
    remapRadialPanelScales,
    radialPanelAspect,
  });
}
