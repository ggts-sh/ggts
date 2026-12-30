/**
 * Granular registration for facet partitioning, grid/wrap layout, free-scale
 * axis sharing, strip measurement, and strip contrast diagnostics.
 * Facet shells self-register; spec-driven apps call this, registerBasic(), or registerAll().
 *
 * @lifecycle experimental
 */
import { facetLayoutTable } from "./facet-layout-table.js";
import { installFacetRuntime } from "./facet-registry.js";
import { createFacetRowSlicer, facetRowBuckets } from "./facet-row-slicer.js";
import { resolveFacet } from "./facets.js";
import { facetSpaceFlags } from "./facets-form.js";
import { capSideStripLabel, isSideStrip, measureFacetStripBand } from "./facets-strip.js";
import { stripContrastWarning } from "./panel-diagnostics-strip.js";
import { placeFacetPanels } from "./panel-layout-facet-place.js";
import { trainFreePanelScales } from "./train-pipeline-scales-position-free.js";

let registered = false;

/** Register facet partitioning, layout, axis sharing, and strip contrast checks. Idempotent. */
export function registerFacets(): void {
  if (registered) return;
  registered = true;
  installFacetRuntime({
    facetLayoutTable,
    resolveFacet,
    facetRowBuckets,
    createFacetRowSlicer,
    facetSpaceFlags,
    measureFacetStripBand,
    capSideStripLabel,
    isSideStrip,
    trainFreePanelScales,
    placeFacetPanels,
    stripContrastWarning,
  });
}
