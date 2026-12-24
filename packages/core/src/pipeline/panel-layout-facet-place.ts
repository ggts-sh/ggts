/**
 * Facet-grid placement: pack panel placements from ticks and chrome entrypoint.
 */
import type {
  LayoutAxisPresentation,
  LayoutTheme,
  Margins,
  PassResult,
  ShareAxis,
  TickFormatter,
} from "../layout/layout.js";
import { layoutPass } from "../layout/layout.js";
import type { TextMeasurer } from "../layout/measure.js";
import type { AxisGuidePlan } from "../layout/temporal-guide.js";
import { measurerForOneRun } from "../layout/truncate.js";

import type { FacetPanelDef } from "./facets.js";
import type { FacetStripConfig } from "./facets-types.js";
import { layoutDomain } from "./layout-helpers.js";
import type { PanelLayoutChrome } from "./panel-layout-chrome.js";
import { computeFacetGridGeometry, memoByParts } from "./panel-layout-facet-geometry.js";
import type { FacetGridLayoutInput } from "./panel-layout-facet-types.js";
import type { FacetSpaceFlags } from "./panel-layout-types.js";
import type {
  DisplayBandFn,
  DisplayScalesFn,
  DisplayTemporalFn,
  PanelPlacement,
} from "./panel-layout-types.js";
import type { RunOptions } from "./types.js";

export function packFacetPanelPlacement(input: {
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

/** Names `panelIndex` in a plan that panels with the same layout share. */
function guidePlanForPanel(plan: AxisGuidePlan, panelIndex: number): AxisGuidePlan {
  if (plan.panelIndex === panelIndex) return plan;
  return Object.freeze({
    ...plan,
    id: `axis:${plan.aesthetic}:panel:${String(panelIndex)}`,
    panelIndex,
  });
}

function passForPanel(run: PassResult, panelIndex: number): PassResult {
  const x = run.x.guidePlan;
  const y = run.y.guidePlan;
  return {
    ...run,
    x: x === undefined ? run.x : { ...run.x, guidePlan: guidePlanForPanel(x, panelIndex) },
    y: y === undefined ? run.y : { ...run.y, guidePlan: guidePlanForPanel(y, panelIndex) },
  };
}

function mapFacetPanelPlacements(input: {
  facetPanels: readonly FacetPanelDef[];
  freeH: boolean;
  freeV: boolean;
  displayScales: DisplayScalesFn;
  displayTemporal: DisplayTemporalFn;
  displayBand: DisplayBandFn;
  mMax: Margins;
  previousGuidePlans: readonly Readonly<{ x?: AxisGuidePlan; y?: AxisGuidePlan }>[];
  colW: number[];
  rowH: number[];
  colX: number[];
  rowY: number[];
  bottomMostRow: number[];
  hBreaks: readonly (number | string)[] | undefined;
  vBreaks: readonly (number | string)[] | undefined;
  formatH: TickFormatter | undefined;
  formatV: TickFormatter | undefined;
  measurer: TextMeasurer;
  layoutTheme: LayoutTheme;
  axis: Readonly<{ x: LayoutAxisPresentation; y: LayoutAxisPresentation }>;
  shareAxis: ShareAxis;
}): PanelPlacement[] {
  const {
    facetPanels,
    freeH,
    freeV,
    displayScales,
    displayTemporal,
    displayBand,
    mMax,
    previousGuidePlans,
    colW,
    rowH,
    colX,
    rowY,
    bottomMostRow,
    hBreaks,
    vBreaks,
    formatH,
    formatV,
    measurer,
    layoutTheme,
    axis,
    shareAxis,
  } = input;

  const passOnce = memoByParts<PassResult>();
  return facetPanels.map((def, p) => {
    const { h, v } = displayScales(p);
    const panelW = colW[def.col]!;
    const panelH = rowH[def.row]!;
    const previous = previousGuidePlans[p]!;
    const run = passOnce([h, v, panelW, panelH, previous], () => {
      const temporal = displayTemporal(p);
      const band = displayBand(p);
      return layoutPass(
        mMax,
        {
          width: panelW + mMax.left + mMax.right,
          height: panelH + mMax.top + mMax.bottom,
          x: layoutDomain(h, hBreaks, temporal.h, band.h),
          y: layoutDomain(v, vBreaks, temporal.v, band.v),
          ...(formatH !== undefined && { formatX: formatH }),
          ...(formatV !== undefined && { formatY: formatV }),
          previousGuidePlans: previous,
          measurer,
          axis,
          shareAxis,
        },
        layoutTheme,
      );
    });
    return packFacetPanelPlacement({
      def,
      colX: colX[def.col]!,
      rowY: rowY[def.row]!,
      panelW,
      panelH,
      freeH,
      freeV,
      bottomMostRow: bottomMostRow[def.col]!,
      ticksRun: passForPanel(run, p),
    });
  });
}

function placeFacetPanels(chromeInput: FacetGridLayoutInput): PanelPlacement[] {
  const input = { ...chromeInput, measurer: measurerForOneRun(chromeInput.measurer) };
  const shareAxis: ShareAxis = memoByParts();
  const geometry = computeFacetGridGeometry(input, shareAxis);
  return mapFacetPanelPlacements({
    facetPanels: input.facetPanels,
    freeH: input.freeH,
    freeV: input.freeV,
    displayScales: input.displayScales,
    displayTemporal: input.displayTemporal,
    displayBand: input.displayBand,
    mMax: geometry.mMax,
    previousGuidePlans: geometry.previousGuidePlans,
    colW: geometry.colW,
    rowH: geometry.rowH,
    colX: geometry.colX,
    rowY: geometry.rowY,
    bottomMostRow: geometry.bottomMostRow,
    hBreaks: input.hBreaks,
    vBreaks: input.vBreaks,
    formatH: input.formatH,
    formatV: input.formatV,
    measurer: input.measurer,
    layoutTheme: input.layoutTheme,
    axis: input.axis,
    shareAxis,
  });
}

export function placeFacetPanelsFromChrome(input: {
  nrow: number;
  ncol: number;
  facetPanels: readonly FacetPanelDef[];
  strip: FacetStripConfig;
  stripBand: number;
  chrome: PanelLayoutChrome;
  space: FacetSpaceFlags;
  axis: Readonly<{ x: LayoutAxisPresentation; y: LayoutAxisPresentation }>;
  options: Pick<RunOptions, "width">;
  rightLabelMargin?: number;
}): PanelPlacement[] {
  const { nrow, ncol, facetPanels, strip, stripBand, chrome, space, axis, options } = input;
  return placeFacetPanels({
    facetPanels,
    nrow,
    ncol,
    freeH: chrome.freeH,
    freeV: chrome.freeV,
    spaceH: chrome.flip ? space.y : space.x,
    spaceV: chrome.flip ? space.x : space.y,
    outerLeftTitle: chrome.vTitlePosition === "top" ? "" : chrome.vTitle,
    outerBottomTitle: chrome.hTitle,
    axisTitleBand: chrome.axisTitleBand,
    legendWidth: chrome.legendBlock.width,
    legendBottomHeight: chrome.legendBlock.bottomHeight,
    rightLabelMargin: input.rightLabelMargin ?? 0,
    optionsWidth: options.width,
    layoutHeight: chrome.layoutHeight,
    topBand: chrome.topBand,
    stripBand,
    stripConfig: strip,
    displayScales: chrome.displayScales,
    displayTemporal: chrome.displayTemporal,
    displayBand: chrome.displayBand,
    hBreaks: chrome.hBreaks,
    vBreaks: chrome.vBreaks,
    formatH: chrome.formatH,
    formatV: chrome.formatV,
    measurer: chrome.measurer,
    layoutTheme: chrome.layoutTheme,
    axis,
  });
}
