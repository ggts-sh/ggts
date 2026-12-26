/**
 * Facet-grid geometry: outer chrome, shared margins, panel sizes (facet_grid
 * `space`), col/row origins.
 */
import type { LayoutAxisPresentation, Margins } from "../layout/layout.js";
import { layout } from "../layout/layout.js";
import type { TextMeasurer } from "../layout/measure.js";
import { PANEL_SPACING } from "../scene.js";
import type { PositionScale } from "../scales/train.js";

import type { FacetPanelDef } from "./facets.js";
import { DEFAULT_FACET_STRIP, type FacetStripConfig } from "./facets-types.js";
import { isVerticalStrip } from "./facets-strip.js";
import {
  type AxisGuidePlanHints,
  type FacetAxisSharing,
  unstampedGuidePlanHints,
} from "./facet-axis-sharing.js";
import {
  elementwiseMaxMargins,
  LEGEND_EDGE_PAD,
  LEGEND_GAP,
  layoutDomain,
  legendGapFor,
} from "./layout-helpers.js";
import type { PanelLayoutChrome } from "./panel-layout-chrome.js";
import type { FacetSpaceFlags } from "./panel-layout-types.js";
import type { RunOptions } from "./types.js";

export interface FacetPlacementInput {
  readonly nrow: number;
  readonly ncol: number;
  readonly facetPanels: readonly FacetPanelDef[];
  readonly strip: FacetStripConfig;
  readonly stripBand: number;
  readonly chrome: PanelLayoutChrome;
  readonly space: FacetSpaceFlags;
  readonly axis: Readonly<{ x: LayoutAxisPresentation; y: LayoutAxisPresentation }>;
  readonly options: Pick<RunOptions, "width">;
  readonly rightLabelMargin?: number;
}

interface FacetOuterChrome {
  spacing: number;
  strip: number;
  stripConfig: FacetStripConfig;
  outerLeft: number;
  gridW: number;
  gridH: number;
  approxW: number;
  approxH: number;
}

interface FacetSharedMarginsResult {
  margins: Margins;
  previousGuidePlanHints: readonly AxisGuidePlanHints[];
}

interface FacetCellGeometry {
  colW: number[];
  rowH: number[];
  colX: number[];
  rowY: number[];
  bottomMostRow: number[];
}

export interface FacetGridGeometry extends FacetCellGeometry {
  mMax: Margins;
  previousGuidePlanHints: readonly AxisGuidePlanHints[];
}

/** Display-axis length of a panel scale: band category count, or the expanded continuous span. */
function scaleLength(scale: PositionScale): number {
  return scale.type === "band"
    ? scale.domain.length
    : Math.abs(scale.transformedDomain[1] - scale.transformedDomain[0]);
}

/**
 * facet_grid(space = "free_*") size multipliers for each column (or row). They
 * average 1 and follow the longest panel scale in that column, so one data unit
 * has the same physical size in every panel. Fixed space, or no measurable
 * length, gives every column the same size.
 */
function spaceShares(input: {
  free: boolean;
  count: number;
  facetPanels: readonly FacetPanelDef[];
  slotOf: (def: FacetPanelDef) => number;
  lengthOf: (panelIndex: number) => number;
}): number[] {
  const lengths = Array.from({ length: input.count }, () => 0);
  if (input.free) {
    input.facetPanels.forEach((def, p) => {
      const slot = input.slotOf(def);
      lengths[slot] = Math.max(lengths[slot]!, input.lengthOf(p));
    });
  }
  const total = lengths.reduce((sum, length) => sum + length, 0);
  if (!(total > 0)) return lengths.map(() => 1);
  return lengths.map((length) => (length * input.count) / total);
}

function computeFacetOuterChrome(input: FacetPlacementInput): FacetOuterChrome {
  const { nrow, ncol, stripBand, strip, chrome, options } = input;
  const rightLabelMargin = input.rightLabelMargin ?? 0;
  const outerLeftTitle = chrome.vTitlePosition === "top" ? "" : chrome.vTitle;
  const legendWidth = chrome.legendBlock.width;
  const legendBottomHeight = chrome.legendBlock.bottomHeight;

  const spacing = PANEL_SPACING;
  const outerLeft = outerLeftTitle === "" ? 0 : chrome.axisTitleBand;
  const outerBottom =
    (chrome.hTitle === "" ? 0 : chrome.axisTitleBand) +
    (legendBottomHeight > 0
      ? legendBottomHeight + legendGapFor(chrome.layoutHeight) + LEGEND_EDGE_PAD
      : 0);
  const outerRight = legendWidth > 0 ? legendWidth + LEGEND_GAP + LEGEND_EDGE_PAD : 0;
  const gridW = Math.max(40, options.width - outerLeft - outerRight);
  const gridH = Math.max(40, chrome.layoutHeight - outerBottom);
  const vertical = isVerticalStrip(strip.position);
  const stripH = vertical ? nrow * stripBand : 0;
  const stripW = vertical ? 0 : ncol * stripBand;
  const approxW = Math.max(
    40,
    (gridW - stripW - (ncol - 1) * spacing - ncol * rightLabelMargin) / ncol,
  );
  const approxH = Math.max(40, (gridH - stripH - (nrow - 1) * spacing) / nrow);

  return {
    spacing,
    strip: stripBand,
    stripConfig: strip,
    outerLeft,
    gridW,
    gridH,
    approxW,
    approxH,
  };
}

function computeFacetSharedMargins(input: {
  facetPanels: readonly FacetPanelDef[];
  chrome: PanelLayoutChrome;
  measurer: TextMeasurer;
  axis: Readonly<{ x: LayoutAxisPresentation; y: LayoutAxisPresentation }>;
  sizeOf: (def: FacetPanelDef) => { width: number; height: number };
  sharing: FacetAxisSharing;
}): FacetSharedMarginsResult {
  const { facetPanels, chrome, measurer, axis, sizeOf, sharing } = input;
  let mMax: Margins = { top: 0, right: 0, bottom: 0, left: 0 };
  const previousGuidePlanHints: AxisGuidePlanHints[] = [];
  for (let p = 0; p < facetPanels.length; p++) {
    const { h, v } = chrome.displayScales(p);
    const size = sizeOf(facetPanels[p]!);
    const { margins, guidePlanHints } = sharing.memoLayoutMargins(
      h,
      v,
      size.width,
      size.height,
      () => {
        const temporal = chrome.displayTemporal(p);
        const band = chrome.displayBand(p);
        const run = layout({
          ...size,
          x: layoutDomain(h, chrome.hBreaks, temporal.h, band.h),
          y: layoutDomain(v, chrome.vBreaks, temporal.v, band.v),
          ...(chrome.formatH !== undefined && { formatX: chrome.formatH }),
          ...(chrome.formatV !== undefined && { formatY: chrome.formatV }),
          measurer,
          axis,
          theme: chrome.layoutTheme,
          shareBandAxis: sharing.shareBandAxis,
        });
        return { margins: run.margins, guidePlanHints: unstampedGuidePlanHints(run) };
      },
    );
    mMax = elementwiseMaxMargins(mMax, margins);
    previousGuidePlanHints.push(guidePlanHints);
  }
  return { margins: mMax, previousGuidePlanHints: Object.freeze(previousGuidePlanHints) };
}

function computeFacetPanelSize(input: {
  nrow: number;
  ncol: number;
  freeH: boolean;
  freeV: boolean;
  mMax: Margins;
  spacing: number;
  strip: number;
  stripConfig?: FacetStripConfig;
  gridW: number;
  gridH: number;
  rightLabelMargin?: number;
}): { panelW: number; panelH: number } {
  const {
    nrow,
    ncol,
    freeH,
    freeV,
    mMax,
    spacing,
    strip,
    stripConfig = DEFAULT_FACET_STRIP,
    gridW,
    gridH,
    rightLabelMargin = 0,
  } = input;
  const leftCount = freeV ? ncol : 1;
  const bottomCount = freeH ? nrow : 1;
  const vertical = isVerticalStrip(stripConfig.position);
  const stripW = vertical ? 0 : ncol * strip;
  const stripH = vertical ? nrow * strip : 0;
  const panelW = Math.max(
    1,
    (gridW -
      leftCount * mMax.left -
      mMax.right -
      stripW -
      (ncol - 1) * spacing -
      ncol * rightLabelMargin) /
      ncol,
  );
  const panelH = Math.max(
    1,
    (gridH - mMax.top - bottomCount * mMax.bottom - stripH - (nrow - 1) * spacing) / nrow,
  );
  return { panelW, panelH };
}

function computeFacetColRowPlacements(input: {
  facetPanels: readonly FacetPanelDef[];
  nrow: number;
  ncol: number;
  freeH: boolean;
  freeV: boolean;
  mMax: Margins;
  outerLeft: number;
  topBand: number;
  spacing: number;
  strip: number;
  stripConfig?: FacetStripConfig;
  colW: readonly number[];
  rowH: readonly number[];
  rightLabelMargin?: number;
}): { colX: number[]; rowY: number[]; bottomMostRow: number[] } {
  const {
    facetPanels,
    nrow,
    ncol,
    freeH,
    freeV,
    mMax,
    outerLeft,
    topBand,
    spacing,
    strip,
    stripConfig = DEFAULT_FACET_STRIP,
    colW,
    rowH,
    rightLabelMargin = 0,
  } = input;

  const colX: number[] = [];
  let xCursor = outerLeft;
  for (let c = 0; c < ncol; c++) {
    if (stripConfig.position === "left") xCursor += strip;
    if (c === 0 || freeV) xCursor += mMax.left;
    colX.push(xCursor);
    xCursor += colW[c]! + rightLabelMargin;
    if (stripConfig.position === "right") xCursor += strip;
    xCursor += spacing;
  }

  const rowY: number[] = [];
  let yCursor = topBand + mMax.top;
  for (let r = 0; r < nrow; r++) {
    if (stripConfig.position === "top") yCursor += strip;
    rowY.push(yCursor);
    yCursor += rowH[r]!;
    if (r === nrow - 1 || freeH) yCursor += mMax.bottom;
    if (stripConfig.position === "bottom") yCursor += strip;
    yCursor += spacing;
  }

  const bottomMostRow: number[] = Array.from({ length: ncol }, () => 0);
  for (const def of facetPanels) {
    if (def.row > bottomMostRow[def.col]!) bottomMostRow[def.col] = def.row;
  }

  return { colX, rowY, bottomMostRow };
}

function computeFacetCellGeometry(input: {
  facetPanels: readonly FacetPanelDef[];
  nrow: number;
  ncol: number;
  freeH: boolean;
  freeV: boolean;
  mMax: Margins;
  outerLeft: number;
  topBand: number;
  spacing: number;
  strip: number;
  stripConfig: FacetStripConfig;
  gridW: number;
  gridH: number;
  rightLabelMargin: number;
  colShare: readonly number[];
  rowShare: readonly number[];
}): FacetCellGeometry {
  const { panelW, panelH } = computeFacetPanelSize(input);
  const colW = input.colShare.map((share) => Math.max(1, panelW * share));
  const rowH = input.rowShare.map((share) => Math.max(1, panelH * share));
  const { colX, rowY, bottomMostRow } = computeFacetColRowPlacements({ ...input, colW, rowH });
  return { colW, rowH, colX, rowY, bottomMostRow };
}

function hasBandPlan(shared: FacetSharedMarginsResult): boolean {
  return shared.previousGuidePlanHints.some(
    (g) => g.x?.scaleType === "band" || g.y?.scaleType === "band",
  );
}

export function computeFacetGridGeometry(
  input: FacetPlacementInput,
  measurer: TextMeasurer,
  sharing: FacetAxisSharing,
): FacetGridGeometry {
  const { chrome, facetPanels, nrow, ncol, space, axis } = input;
  const outer = computeFacetOuterChrome(input);
  const sharedInput = { facetPanels, chrome, measurer, axis, sharing };
  const spaceH = chrome.flip ? space.y : space.x;
  const spaceV = chrome.flip ? space.x : space.y;

  const colShare = spaceShares({
    free: spaceH,
    count: ncol,
    facetPanels,
    slotOf: (def) => def.col,
    lengthOf: (p) => scaleLength(chrome.displayScales(p).h),
  });
  const rowShare = spaceShares({
    free: spaceV,
    count: nrow,
    facetPanels,
    slotOf: (def) => def.row,
    lengthOf: (p) => scaleLength(chrome.displayScales(p).v),
  });

  const cellInput = {
    facetPanels,
    nrow,
    ncol,
    freeH: chrome.freeH,
    freeV: chrome.freeV,
    outerLeft: outer.outerLeft,
    topBand: chrome.topBand,
    spacing: outer.spacing,
    strip: outer.strip,
    stripConfig: outer.stripConfig,
    gridW: outer.gridW,
    gridH: outer.gridH,
    rightLabelMargin: input.rightLabelMargin ?? 0,
    colShare,
    rowShare,
  };

  const shared = computeFacetSharedMargins({
    ...sharedInput,
    sizeOf: (def) => ({
      width: outer.approxW * colShare[def.col]!,
      height: outer.approxH * rowShare[def.row]!,
    }),
  });
  const cells = computeFacetCellGeometry({ ...cellInput, mMax: shared.margins });

  if (hasBandPlan(shared)) {
    const shared2 = computeFacetSharedMargins({
      ...sharedInput,
      sizeOf: (def) => ({
        width: cells.colW[def.col]! + shared.margins.left + shared.margins.right,
        height: cells.rowH[def.row]! + shared.margins.top + shared.margins.bottom,
      }),
    });
    const mMax = elementwiseMaxMargins(shared.margins, shared2.margins);
    const cells2 = computeFacetCellGeometry({ ...cellInput, mMax });
    return {
      mMax,
      previousGuidePlanHints: shared2.previousGuidePlanHints,
      ...cells2,
    };
  }

  return {
    mMax: shared.margins,
    previousGuidePlanHints: shared.previousGuidePlanHints,
    ...cells,
  };
}
