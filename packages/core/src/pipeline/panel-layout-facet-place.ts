/**
 * Facet-grid placement: run the shared layout pass per panel using resolved
 * PanelLayoutChrome directly, then stamp per-panel guide plans.
 */
import type { PassResult } from "../layout/layout.js";
import { layoutPass } from "../layout/layout.js";
import type { TextMeasurer } from "../layout/measure.js";
import { measurerForOneRun } from "../layout/truncate.js";

import type { FacetPanelDef } from "./facets.js";
import {
  createFacetAxisSharing,
  type FacetAxisSharing,
  stampPassGuidePlans,
} from "./facet-axis-sharing.js";
import { layoutDomain } from "./layout-helpers.js";
import {
  computeFacetGridGeometry,
  type FacetGridGeometry,
  type FacetPlacementInput,
} from "./panel-layout-facet-geometry.js";
import type { PanelPlacement } from "./panel-layout-types.js";

function packFacetPanelPlacement(input: {
  def: FacetPanelDef;
  colX: number;
  rowY: number;
  panelW: number;
  panelH: number;
  freeH: boolean;
  freeV: boolean;
  bottomMostRow: number;
  ticksRun: PassResult;
}): PanelPlacement {
  const { def, colX, rowY, panelW, panelH, freeH, freeV, bottomMostRow, ticksRun } = input;
  return {
    x: colX,
    y: rowY,
    width: panelW,
    height: panelH,
    ticksH: ticksRun.x.ticks,
    ticksV: ticksRun.y.ticks,
    ...(ticksRun.x.guidePlan !== undefined && { hGuidePlan: ticksRun.x.guidePlan }),
    ...(ticksRun.y.guidePlan !== undefined && { vGuidePlan: ticksRun.y.guidePlan }),
    showAxisX: freeH || def.row === bottomMostRow,
    showAxisY: freeV || def.col === 0,
  };
}

function mapFacetPanelPlacements(
  input: FacetPlacementInput,
  geometry: FacetGridGeometry,
  measurer: TextMeasurer,
  sharing: FacetAxisSharing,
): PanelPlacement[] {
  const { facetPanels, chrome, axis } = input;
  const { mMax, previousGuidePlanHints, colW, rowH, colX, rowY, bottomMostRow } = geometry;

  return facetPanels.map((def, p) => {
    const { h, v } = chrome.displayScales(p);
    const panelW = colW[def.col]!;
    const panelH = rowH[def.row]!;
    const previousHints = previousGuidePlanHints[p]!;
    const run = sharing.memoPass(h, v, panelW, panelH, previousHints, () => {
      const temporal = chrome.displayTemporal(p);
      const band = chrome.displayBand(p);
      return layoutPass(
        mMax,
        {
          width: panelW + mMax.left + mMax.right,
          height: panelH + mMax.top + mMax.bottom,
          x: layoutDomain(h, chrome.hBreaks, temporal.h, band.h),
          y: layoutDomain(v, chrome.vBreaks, temporal.v, band.v),
          ...(chrome.formatH !== undefined && { formatX: chrome.formatH }),
          ...(chrome.formatV !== undefined && { formatY: chrome.formatV }),
          previousGuidePlans: previousHints,
          measurer,
          axis,
          shareBandAxis: sharing.shareBandAxis,
        },
        chrome.layoutTheme,
      );
    });
    return packFacetPanelPlacement({
      def,
      colX: colX[def.col]!,
      rowY: rowY[def.row]!,
      panelW,
      panelH,
      freeH: chrome.freeH,
      freeV: chrome.freeV,
      bottomMostRow: bottomMostRow[def.col]!,
      ticksRun: stampPassGuidePlans(run, p),
    });
  });
}

export function placeFacetPanels(input: FacetPlacementInput): PanelPlacement[] {
  const measurer = measurerForOneRun(input.chrome.measurer);
  const sharing = createFacetAxisSharing();
  const geometry = computeFacetGridGeometry(input, measurer, sharing);
  return mapFacetPanelPlacements(input, geometry, measurer, sharing);
}
