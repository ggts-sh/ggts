/** Micro-specs for the 6 Reference grammar sections, facets, coords, and positions. */
import type { CoordTypeName } from "../../packages/spec/src/coord-reference.ts";
import type { PositionName } from "../../packages/spec/src/schema-catalog.ts";

import {
  ACCENT,
  INK,
  LINE,
  MUTED,
  fixedAes,
  miniAxesPlot,
  miniPlot,
  renderPictogram,
  type GrammarSectionSlug,
} from "./render.ts";

const BARS = [
  { x: "a", y: 2.2 },
  { x: "b", y: 4.5 },
  { x: "c", y: 3.1 },
];

const SERIES = [
  { x: 1, y: 1.4 },
  { x: 2, y: 3.4 },
  { x: 3, y: 2.4 },
  { x: 4, y: 4.2 },
];

const GROUPED_BARS = [
  { x: "a", y: 2.2, g: "1" },
  { x: "a", y: 3.4, g: "2" },
  { x: "b", y: 4.2, g: "1" },
  { x: "b", y: 2.0, g: "2" },
];

const HIST_DATA = [
  1, 1.2, 1.4, 2.0, 2.1, 2.2, 2.4, 2.5, 2.7, 3.0, 3.1, 3.3, 3.4, 3.5, 4.1, 4.2, 4.8,
].map((x) => ({ x }));

const FACET_2X2 = [
  { x: 1, y: 1, p: "A", r: "r1", c: "c1" },
  { x: 2, y: 3, p: "A", r: "r1", c: "c1" },
  { x: 3, y: 2, p: "A", r: "r1", c: "c1" },
  { x: 1, y: 3, p: "B", r: "r1", c: "c2" },
  { x: 2, y: 1, p: "B", r: "r1", c: "c2" },
  { x: 3, y: 4, p: "B", r: "r1", c: "c2" },
  { x: 1, y: 2, p: "C", r: "r2", c: "c1" },
  { x: 2, y: 4, p: "C", r: "r2", c: "c1" },
  { x: 3, y: 3, p: "C", r: "r2", c: "c1" },
  { x: 1, y: 4, p: "D", r: "r2", c: "c2" },
  { x: 2, y: 2, p: "D", r: "r2", c: "c2" },
  { x: 3, y: 1, p: "D", r: "r2", c: "c2" },
];

const SQUARE_POLY = [
  { x: 1, y: 1, g: "a" },
  { x: 4, y: 1, g: "a" },
  { x: 4, y: 3.5, g: "a" },
  { x: 2.6, y: 4.5, g: "a" },
  { x: 1, y: 3.2, g: "a" },
];

const RADIAL_BARS = [
  { x: "a", y: 3, g: "1" },
  { x: "b", y: 5, g: "2" },
  { x: "c", y: 4, g: "3" },
  { x: "d", y: 2, g: "4" },
];

export function buildSectionPictograms(): Record<GrammarSectionSlug, string> {
  return {
    geoms: renderPictogram(
      miniAxesPlot(SERIES, { x: "x", y: "y" })
        .geomLine({ linewidth: 2.5, aes: fixedAes({ color: MUTED }) })
        .geomPoint({ size: 5, aes: fixedAes({ color: ACCENT }) }),
      "rp-sec-geoms",
    ),
    stats: renderPictogram(
      miniPlot(HIST_DATA, { x: "x" }).geomHistogram({
        bins: 5,
        aes: fixedAes({ fill: INK, color: LINE }),
      }),
      "rp-sec-stats",
    ),
    positions: renderPictogram(
      miniPlot(GROUPED_BARS, { x: "x", y: "y", fill: "g" })
        .geomCol({ position: "dodge" })
        .scaleFillOrdinal({ range: [INK, ACCENT] }),
      "rp-sec-positions",
    ),
    scales: renderPictogram(
      miniPlot(
        [
          { x: 1, y: 2, s: 1, c: 1 },
          { x: 2, y: 2, s: 2, c: 2 },
          { x: 3, y: 2, s: 3, c: 3 },
          { x: 4, y: 2, s: 4, c: 4 },
        ],
        { x: "x", y: "y", size: "s", color: "c" },
      )
        .geomPoint()
        .scaleColorGradient({ low: LINE, high: ACCENT })
        .scaleSizeContinuous({ range: [3, 9] }),
      "rp-sec-scales",
    ),
    facets: renderPictogram(
      miniPlot(FACET_2X2, { x: "x", y: "y" })
        .geomLine({ linewidth: 2.5, aes: fixedAes({ color: INK }) })
        .facet({ wrap: "p", ncol: 2, strip: { show: false } })
        .theme({
          name: "sparkline",
          showPanelBorder: true,
          panelBorder: LINE,
          panelBorderWidth: 1.5,
        }),
      "rp-sec-facets",
    ),
    coords: renderPictogram(
      miniAxesPlot(BARS, { x: "x", y: "y" })
        .geomCol({ aes: fixedAes({ fill: ACCENT }) })
        .coordFlip(),
      "rp-sec-coords",
    ),
  };
}

export function buildFacetPictograms(): Record<"wrap" | "grid", string> {
  return {
    wrap: renderPictogram(
      miniPlot(
        FACET_2X2.filter((d) => d.p !== "D"),
        { x: "x", y: "y" },
      )
        .geomLine({ linewidth: 2.5, aes: fixedAes({ color: ACCENT }) })
        .facet({ wrap: "p", ncol: 2, strip: { show: false } })
        .theme({
          name: "sparkline",
          showPanelBorder: true,
          panelBorder: MUTED,
          panelBorderWidth: 1.5,
        }),
      "rp-facet-wrap",
    ),
    grid: renderPictogram(
      miniPlot(FACET_2X2, { x: "x", y: "y" })
        .geomPoint({ size: 3.2, aes: fixedAes({ color: INK }) })
        .facet({ rows: "r", cols: "c", strip: { show: false } })
        .theme({
          name: "sparkline",
          showPanelBorder: true,
          panelBorder: MUTED,
          panelBorderWidth: 1.5,
        }),
      "rp-facet-grid",
    ),
  };
}

export function buildCoordPictograms(): Record<CoordTypeName, string> {
  return {
    cartesian: renderPictogram(
      miniAxesPlot(SERIES, { x: "x", y: "y" }).geomLine({
        linewidth: 3,
        aes: fixedAes({ color: INK }),
      }),
      "rp-coord-cartesian",
    ),
    flip: renderPictogram(
      miniAxesPlot(BARS, { x: "x", y: "y" })
        .geomCol({ aes: fixedAes({ fill: ACCENT }) })
        .coordFlip(),
      "rp-coord-flip",
    ),
    transform: renderPictogram(
      miniAxesPlot(
        [
          { x: 1, y: 1 },
          { x: 2, y: 3 },
          { x: 4, y: 6 },
          { x: 8, y: 10 },
          { x: 16, y: 14 },
        ],
        { x: "x", y: "y" },
      )
        .geomLine({ linewidth: 3, aes: fixedAes({ color: ACCENT }) })
        .coordTransform({ x: "log10" }),
      "rp-coord-transform",
    ),
    fixed: renderPictogram(
      miniAxesPlot(
        [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
        { x: "x", y: "y" },
      )
        .geomLine({ linewidth: 3, aes: fixedAes({ color: INK }) })
        .geomPoint({ size: 4.5, aes: fixedAes({ color: ACCENT }) })
        .coordFixed({ ratio: 1 })
        .theme({
          name: "sparkline",
          showPanelBorder: true,
          panelBorder: MUTED,
          panelBorderWidth: 2,
        }),
      "rp-coord-fixed",
    ),
    sf: renderPictogram(
      miniPlot(SQUARE_POLY, { x: "x", y: "y", group: "g" })
        .geomPolygon({ linewidth: 2, aes: fixedAes({ fill: ACCENT, color: INK }) })
        .coordFixed({ ratio: 1 }),
      "rp-coord-sf",
    ),
    radial: renderPictogram(
      miniPlot(RADIAL_BARS, { x: "x", y: "y", fill: "g" })
        .geomCol({ width: 0.9 })
        .scaleFillOrdinal({ range: [INK, ACCENT, MUTED, LINE] })
        .coordRadial({ innerRadius: 0.25 }),
      "rp-coord-radial",
    ),
  };
}

export function buildPositionPictograms(): Record<PositionName, string> {
  const jitterPts = [
    { x: "a", y: 1.5, g: "1" },
    { x: "a", y: 2.0, g: "1" },
    { x: "a", y: 2.4, g: "1" },
    { x: "b", y: 1.8, g: "2" },
    { x: "b", y: 2.8, g: "2" },
    { x: "b", y: 3.2, g: "2" },
    { x: "c", y: 1.2, g: "1" },
    { x: "c", y: 2.5, g: "1" },
  ];
  const pairBars = [
    { x: "a", y: 1.8, g: "1" },
    { x: "a", y: 2.6, g: "2" },
    { x: "b", y: 2.9, g: "1" },
    { x: "b", y: 1.4, g: "2" },
  ];
  const nudgePts = [
    { x: 1, y: 1.5 },
    { x: 2, y: 3.2 },
    { x: 3, y: 2.2 },
  ];
  return {
    identity: renderPictogram(
      miniPlot(pairBars, { x: "x", y: "y", fill: "g" })
        .geomCol({ position: "identity", alpha: 0.6 })
        .scaleFillOrdinal({ range: [INK, ACCENT] }),
      "rp-pos-identity",
    ),
    stack: renderPictogram(
      miniPlot(pairBars, { x: "x", y: "y", fill: "g" })
        .geomCol({ position: "stack" })
        .scaleFillOrdinal({ range: [INK, ACCENT] }),
      "rp-pos-stack",
    ),
    fill: renderPictogram(
      miniPlot(pairBars, { x: "x", y: "y", fill: "g" })
        .geomCol({ position: "fill" })
        .scaleFillOrdinal({ range: [INK, ACCENT] }),
      "rp-pos-fill",
    ),
    dodge: renderPictogram(
      miniPlot(pairBars, { x: "x", y: "y", fill: "g" })
        .geomCol({ position: "dodge" })
        .scaleFillOrdinal({ range: [INK, ACCENT] }),
      "rp-pos-dodge",
    ),
    jitter: renderPictogram(
      miniPlot(jitterPts, { x: "x", y: "y", color: "g" })
        .geomPoint({
          position: "jitter",
          positionParams: { width: 0.25, height: 0.2, seed: 7 },
          size: 4,
        })
        .scaleColorOrdinal({ range: [INK, ACCENT] }),
      "rp-pos-jitter",
    ),
    nudge: renderPictogram(
      miniPlot(nudgePts, { x: "x", y: "y" })
        .geomPoint({ size: 3.8, aes: fixedAes({ color: MUTED }) })
        .geomPoint({
          position: "nudge",
          positionParams: { x: 0.28, y: 0.35 },
          size: 3.8,
          aes: fixedAes({ color: ACCENT }),
        }),
      "rp-pos-nudge",
    ),
    repel: renderPictogram(
      miniPlot(
        [
          { x: 2, y: 2, label: "a" },
          { x: 2.05, y: 2.08, label: "b" },
          { x: 2.1, y: 2.02, label: "c" },
        ],
        { x: "x", y: "y", label: "label" },
      )
        .geomPoint({ size: 3.2, aes: fixedAes({ color: INK }) })
        .geomText({ position: "repel", size: 18, aes: fixedAes({ color: ACCENT }) }),
      "rp-pos-repel",
    ),
  };
}
