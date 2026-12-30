/**
 * Optional facet runtime, installed by registerFacets()/registerBasic()/registerAll()
 * or <Facet*>/<FacetWrap>/<FacetGrid> shells.
 */
import type { facetLayoutTable } from "./facet-layout-table.js";
import type { createFacetRowSlicer, facetRowBuckets } from "./facet-row-slicer.js";
import type { resolveFacet } from "./facets.js";
import type { facetSpaceFlags } from "./facets-form.js";
import type { capSideStripLabel, isSideStrip, measureFacetStripBand } from "./facets-strip.js";
import type { stripContrastWarning } from "./panel-diagnostics-strip.js";
import type { placeFacetPanels } from "./panel-layout-facet-place.js";
import type { trainFreePanelScales } from "./train-pipeline-scales-position-free.js";
import { PipelineError } from "./types.js";

export interface FacetRuntime {
  facetLayoutTable: typeof facetLayoutTable;
  resolveFacet: typeof resolveFacet;
  facetRowBuckets: typeof facetRowBuckets;
  createFacetRowSlicer: typeof createFacetRowSlicer;
  facetSpaceFlags: typeof facetSpaceFlags;
  measureFacetStripBand: typeof measureFacetStripBand;
  capSideStripLabel: typeof capSideStripLabel;
  isSideStrip: typeof isSideStrip;
  trainFreePanelScales: typeof trainFreePanelScales;
  placeFacetPanels: typeof placeFacetPanels;
  stripContrastWarning: typeof stripContrastWarning;
}

let runtime: FacetRuntime | null = null;

export function installFacetRuntime(next: FacetRuntime): void {
  runtime = next;
}

export function getFacetRuntime(): FacetRuntime | null {
  return runtime;
}

export function requireFacetRuntime(): FacetRuntime {
  if (runtime === null) {
    throw new PipelineError(
      "unsupported-param",
      "/facet",
      "Facet layout is not registered in this build. Call registerFacets() from @ggts-sh/core/headless/register at startup, call registerBasic() / registerAll() from @ggts-sh/core, or render <FacetWrap> / <FacetGrid> / <Facet>.",
    );
  }
  return runtime;
}
