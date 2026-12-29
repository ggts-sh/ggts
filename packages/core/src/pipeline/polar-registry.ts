/**
 * Optional polar/radial coordinate runtime, installed by
 * registerPolar()/registerBasic()/registerAll() or <CoordPolar>/<CoordRadial> shells.
 */
import type {
  buildPolarProjector,
  polarProjectPanelPoint,
  polarUnproject,
} from "../coord-polar.js";

import type { projectPolarGeometryBatches } from "./coord-polar-geometry.js";
import type { radialPanelAspect, remapRadialPanelScales } from "./coord-polar-scales.js";
import { PipelineError } from "./types.js";

export interface PolarRuntime {
  buildPolarProjector: typeof buildPolarProjector;
  polarProjectPanelPoint: typeof polarProjectPanelPoint;
  polarUnproject: typeof polarUnproject;
  projectPolarGeometryBatches: typeof projectPolarGeometryBatches;
  remapRadialPanelScales: typeof remapRadialPanelScales;
  radialPanelAspect: typeof radialPanelAspect;
}

let runtime: PolarRuntime | null = null;

export function installPolarRuntime(next: PolarRuntime): void {
  runtime = next;
}

export function getPolarRuntime(): PolarRuntime | null {
  return runtime;
}

export function requirePolarRuntime(): PolarRuntime {
  if (runtime === null) {
    throw new PipelineError(
      "unsupported-param",
      "/coord",
      "Polar/radial coordinates are not registered in this build. Call registerPolar() from @ggts-sh/core/headless/register once at startup, call registerBasic() / registerAll() from @ggts-sh/core, or render <CoordPolar> / <CoordRadial>.",
    );
  }
  return runtime;
}
