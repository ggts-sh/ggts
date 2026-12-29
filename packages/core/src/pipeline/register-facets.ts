/**
 * Granular registration for facet partitioning, grid/wrap layout, free-scale
 * axis sharing, strip measurement, and strip contrast diagnostics.
 * Facet shells self-register; spec-driven apps call this, registerBasic(), or registerAll().
 *
 * @lifecycle experimental
 */
import { createFreeScaleDeduper } from "./facet-axis-sharing.js";
import { installFacetRuntime } from "./facet-registry.js";
import { resolveFacet } from "./facets.js";
import { facetSpaceFlags } from "./facets-form.js";
import { capSideStripLabel, isSideStrip, measureFacetStripBand } from "./facets-strip.js";
import { stripContrastWarning } from "./panel-diagnostics-strip.js";
import { placeFacetPanels } from "./panel-layout-facet-place.js";

let registered = false;

/** Register facet partitioning, layout, axis sharing, and strip contrast checks. Idempotent. */
export function registerFacets(): void {
  if (registered) return;
  registered = true;
  installFacetRuntime({
    resolveFacet,
    facetSpaceFlags,
    measureFacetStripBand,
    capSideStripLabel,
    isSideStrip,
    createFreeScaleDeduper,
    placeFacetPanels,
    stripContrastWarning,
  });
}
