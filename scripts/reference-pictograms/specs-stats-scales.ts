/** Micro-specs for all 29 KNOWN_STATS and all 100 primary scale reference entries. */
import {
  scaleReferencePrimaries,
  type ScaleReferenceEntry,
} from "../../packages/spec/src/scale-reference.ts";
import type { StatName } from "../../packages/spec/src/schema-catalog.ts";

import {
  BOX_DATA,
  CLOUD_2D,
  COUNT_CATS,
  DIST,
  GRID_3X3,
  OVERPLOT_PTS,
  PTS,
  SF_DATA,
} from "./fixtures.ts";
import {
  ACCENT,
  INK,
  LINE,
  MUTED,
  fixedAes,
  miniAxesPlot,
  miniPlot,
  renderPictogram,
} from "./render.ts";

function statIcon(name: StatName, builder: Parameters<typeof renderPictogram>[0]): string {
  return renderPictogram(builder, `rp-s-${name}`);
}

export function buildStatPictograms(): Record<StatName, string> {
  const s = statIcon;
  return {
    identity: s(
      "identity",
      miniPlot(PTS.slice(0, 4), { x: "x", y: "y" }).geomPoint({
        size: 5,
        aes: fixedAes({ color: INK }),
      }),
    ),
    unique: s(
      "unique",
      miniPlot(
        [
          { x: 1, y: 2 },
          { x: 1, y: 2 },
          { x: 2, y: 3.5 },
          { x: 3, y: 1.8 },
        ],
        { x: "x", y: "y" },
      ).geomPoint({ stat: "unique", size: 5.5, aes: fixedAes({ color: ACCENT }) }),
    ),
    manual: s(
      "manual",
      miniPlot(
        [
          { x: 1, y: 1 },
          { x: 2, y: 2.5 },
          { x: 3, y: 4 },
        ],
        { x: "x", y: "y" },
      )
        .geomLine({ linewidth: 2, aes: fixedAes({ color: MUTED }) })
        .geomPoint({ size: 5, aes: fixedAes({ color: ACCENT }) }),
    ),
    connect: s(
      "connect",
      miniPlot(PTS.slice(0, 4), { x: "x", y: "y" }).geomStep({
        linewidth: 3,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    count: s(
      "count",
      miniPlot(COUNT_CATS, { x: "x" }).geomBar({ aes: fixedAes({ fill: ACCENT }) }),
    ),
    bin: s(
      "bin",
      miniPlot(DIST, { x: "x" }).geomHistogram({
        bins: 5,
        aes: fixedAes({ fill: INK, color: LINE }),
      }),
    ),
    bin_hex: s(
      "bin_hex",
      miniPlot(CLOUD_2D, { x: "x", y: "y" })
        .geomHex({ bins: 4 })
        .scaleFillGradient({ low: LINE, high: ACCENT }),
    ),
    bin_2d: s(
      "bin_2d",
      miniPlot(CLOUD_2D, { x: "x", y: "y" })
        .geomBin2d({ bins: 3 })
        .scaleFillGradient({ low: LINE, high: INK }),
    ),
    smooth: s(
      "smooth",
      miniPlot(PTS.slice(0, 4), { x: "x", y: "y" })
        .geomPoint({ size: 3, aes: fixedAes({ color: MUTED }) })
        .geomSmooth({ method: "lm", n: 16, linewidth: 3, aes: fixedAes({ color: ACCENT }) }),
    ),
    quantile: s(
      "quantile",
      miniPlot(CLOUD_2D, { x: "x", y: "y" })
        .geomPoint({ size: 2.2, aes: fixedAes({ color: MUTED }) })
        .geomQuantile({
          quantiles: [0.25, 0.75],
          n: 12,
          linewidth: 2.5,
          aes: fixedAes({ color: ACCENT }),
        }),
    ),
    boxplot: s(
      "boxplot",
      miniPlot(BOX_DATA, { x: "g", y: "y" }).geomBoxplot({
        linewidth: 2,
        aes: fixedAes({ fill: LINE, color: INK }),
      }),
    ),
    density: s(
      "density",
      miniPlot(DIST, { x: "x" }).geomDensity({
        n: 24,
        alpha: 0.45,
        aes: fixedAes({ fill: ACCENT, color: ACCENT }),
      }),
    ),
    summary: s(
      "summary",
      miniPlot(BOX_DATA, { x: "g", y: "y" }).geomPointrange({
        stat: "summary",
        fun: "mean",
        funMin: "min",
        funMax: "max",
        size: 5,
        linewidth: 2.5,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    sum: s(
      "sum",
      miniPlot(OVERPLOT_PTS, { x: "x", y: "y" })
        .geomCount({ aes: fixedAes({ color: ACCENT }) })
        .scaleSizeContinuous({ range: [4, 10] }),
    ),
    ydensity: s(
      "ydensity",
      miniPlot(BOX_DATA, { x: "g", y: "y" }).geomViolin({
        n: 20,
        linewidth: 2,
        aes: fixedAes({ fill: ACCENT, color: INK }),
      }),
    ),
    function: s(
      "function",
      miniPlot([{ x: -2 }, { x: 2 }], { x: "x" }).geomFunction({
        fun: "dnorm",
        n: 24,
        linewidth: 3,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    ecdf: s(
      "ecdf",
      miniPlot(DIST, { x: "x" }).geomLine({
        stat: "ecdf",
        linewidth: 3,
        aes: fixedAes({ color: INK }),
      }),
    ),
    summary_bin: s(
      "summary_bin",
      miniPlot(CLOUD_2D, { x: "x", y: "y" }).geomPoint({
        stat: "summary_bin",
        bins: 4,
        fun: "mean",
        size: 5,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    summary_rolling: s(
      "summary_rolling",
      miniPlot(
        [
          { x: 1, y: 1 },
          { x: 2, y: 4 },
          { x: 3, y: 2 },
          { x: 4, y: 5 },
          { x: 5, y: 3 },
        ],
        { x: "x", y: "y" },
      )
        .geomPoint({ size: 2.5, aes: fixedAes({ color: MUTED }) })
        .geomLine({
          stat: "summary_rolling",
          window: 2,
          linewidth: 3,
          aes: fixedAes({ color: ACCENT }),
        }),
    ),
    contour: s(
      "contour",
      miniPlot(GRID_3X3, { x: "x", y: "y", z: "v" }).geomContour({
        linewidth: 2,
        aes: fixedAes({ color: INK }),
      }),
    ),
    align: s(
      "align",
      miniPlot(
        [
          { x: 1, y: 1, g: "a" },
          { x: 3, y: 3, g: "a" },
          { x: 2, y: 2, g: "b" },
          { x: 4, y: 1, g: "b" },
        ],
        { x: "x", y: "y", fill: "g" },
      )
        .geomArea({ stat: "align", position: "stack", alpha: 0.7 })
        .scaleFillOrdinal({ range: [INK, ACCENT] }),
    ),
    density_2d: s(
      "density_2d",
      miniPlot(CLOUD_2D, { x: "x", y: "y" }).geomDensity2d({
        n: 12,
        bins: 4,
        linewidth: 2,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    density_2d_filled: s(
      "density_2d_filled",
      miniPlot(CLOUD_2D, { x: "x", y: "y" })
        .geomDensity2dFilled({ bins: 4 })
        .scaleFillGradient({ low: LINE, high: ACCENT }),
    ),
    bindot: s(
      "bindot",
      miniPlot(DIST, { x: "x" }).geomDotplot({ binwidth: 0.7, aes: fixedAes({ fill: ACCENT }) }),
    ),
    ellipse: s(
      "ellipse",
      miniPlot(CLOUD_2D, { x: "x", y: "y" })
        .geomPoint({ size: 2.2, aes: fixedAes({ color: MUTED }) })
        .geomPath({ stat: "ellipse", linewidth: 2.5, aes: fixedAes({ color: ACCENT }) }),
    ),
    sf: s(
      "sf",
      miniPlot(SF_DATA, { geometry: "geometry" }).geomSf({
        linewidth: 2,
        aes: fixedAes({ fill: ACCENT, color: INK }),
      }),
    ),
    sf_coordinates: s(
      "sf_coordinates",
      miniPlot(SF_DATA, { geometry: "geometry", label: "label" })
        .geomSf({ linewidth: 1.5, aes: fixedAes({ fill: LINE, color: MUTED }) })
        .geomSfText({ size: 22, aes: fixedAes({ color: INK }) }),
    ),
    qq: s(
      "qq",
      miniPlot(DIST, { sample: "x" }).geomQq({ size: 3.2, aes: fixedAes({ color: INK }) }),
    ),
    qq_line: s(
      "qq_line",
      miniPlot(DIST, { sample: "x" })
        .geomQq({ size: 2.6, aes: fixedAes({ color: MUTED }) })
        .geomQqLine({ linewidth: 2.5, aes: fixedAes({ color: ACCENT }) }),
    ),
  };
}

function scaleBuilder(entry: ScaleReferenceEntry) {
  const rowPts = [
    { x: 1, y: 1 },
    { x: 2, y: 2 },
    { x: 3, y: 3 },
    { x: 4, y: 4 },
  ];
  if (entry.family === "color-fill") {
    const tiles = [1, 2, 3, 4].map((x) => ({ x, y: 1, c: String(x), v: x }));
    if (entry.slug.includes("grey")) {
      return miniPlot(tiles, { x: "x", y: "y", fill: "c" })
        .geomTile()
        .scaleFillOrdinal({ range: [LINE, "#9ca2a9", MUTED, INK] });
    }
    if (entry.scaleType === "ordinal" || entry.scaleType === "identity") {
      return miniPlot(tiles, { x: "x", y: "y", fill: "c" })
        .geomTile()
        .scaleFillOrdinal({ range: [INK, ACCENT, MUTED, LINE] });
    }
    if (entry.slug.includes("gradient2") || entry.slug.includes("steps2")) {
      return miniPlot(tiles, { x: "x", y: "y", fill: "c" })
        .geomTile()
        .scaleFillOrdinal({ range: [INK, MUTED, LINE, ACCENT] });
    }
    return miniPlot(tiles, { x: "x", y: "y", fill: "v" })
      .geomTile()
      .scaleFillGradient({ low: LINE, high: ACCENT });
  }
  if (entry.family === "position-binned") {
    return miniAxesPlot(DIST, { x: "x" }).geomHistogram({
      bins: 4,
      aes: fixedAes({ fill: ACCENT, color: LINE }),
    });
  }
  if (entry.family === "position-temporal") {
    const dates = [
      { x: "2026-01-01", y: 1 },
      { x: "2026-03-01", y: 3 },
      { x: "2026-06-01", y: 2 },
      { x: "2026-09-01", y: 4 },
    ];
    return miniAxesPlot(dates, { x: "x", y: "y" })
      .geomLine({ linewidth: 3, aes: fixedAes({ color: ACCENT }) })
      .scaleXDate();
  }
  if (entry.family === "position-discrete") {
    return miniAxesPlot(
      [
        { x: "a", y: 2 },
        { x: "b", y: 4 },
        { x: "c", y: 3 },
      ],
      { x: "x", y: "y" },
    ).geomCol({ aes: fixedAes({ fill: INK }) });
  }
  if (entry.family === "numeric-style") {
    if (entry.aesthetics.includes("alpha")) {
      return miniPlot(
        [1, 2, 3, 4].map((x) => ({ x, y: 1, a: x })),
        { x: "x", y: "y", alpha: "a" },
      )
        .geomPoint({ size: 7, aes: fixedAes({ color: ACCENT }) })
        .scaleAlphaContinuous({ range: [0.2, 1] });
    }
    if (entry.aesthetics.includes("linewidth")) {
      return miniPlot(
        [1, 2, 3].map((i) => ({ x: 1, xend: 4, y: i, yend: i, w: i })),
        { x: "x", xend: "xend", y: "y", yend: "yend", linewidth: "w" },
      )
        .geomSegment({ aes: fixedAes({ color: INK }) })
        .scaleLinewidthContinuous({ range: [1.5, 6] });
    }
    return miniPlot(
      [1, 2, 3, 4].map((x) => ({ x, y: 1, s: x })),
      { x: "x", y: "y", size: "s" },
    )
      .geomPoint({ aes: fixedAes({ color: ACCENT }) })
      .scaleSizeContinuous({ range: [2.5, 9] });
  }
  if (entry.family === "finite-style") {
    if (entry.aesthetics.includes("linetype")) {
      return miniPlot(
        [
          { x: 1, y: 1, g: "a" },
          { x: 4, y: 1, g: "a" },
          { x: 1, y: 2, g: "b" },
          { x: 4, y: 2, g: "b" },
        ],
        { x: "x", y: "y", linetype: "g" },
      ).geomLine({ linewidth: 3, aes: fixedAes({ color: INK }) });
    }
    return miniPlot(
      [
        { x: 1, y: 1, g: "a" },
        { x: 2.5, y: 2.5, g: "b" },
        { x: 4, y: 1, g: "c" },
      ],
      { x: "x", y: "y", shape: "g" },
    ).geomPoint({ size: 6, aes: fixedAes({ color: ACCENT }) });
  }
  if (entry.transform === "log10") {
    return miniAxesPlot(
      [1, 2, 4, 8, 16].map((x) => ({ x, y: x })),
      { x: "x", y: "y" },
    )
      .geomLine({ linewidth: 3, aes: fixedAes({ color: ACCENT }) })
      .scaleXLog10();
  }
  if (entry.transform === "sqrt") {
    return miniAxesPlot(
      [1, 2, 4, 8, 16].map((x) => ({ x, y: x })),
      { x: "x", y: "y" },
    )
      .geomLine({ linewidth: 3, aes: fixedAes({ color: ACCENT }) })
      .scaleXSqrt();
  }
  if (entry.slug.endsWith("_reverse")) {
    return miniAxesPlot(rowPts, { x: "x", y: "y" })
      .geomLine({ linewidth: 3, aes: fixedAes({ color: INK }) })
      .scaleXReverse();
  }
  return miniAxesPlot(rowPts, { x: "x", y: "y" }).geomLine({
    linewidth: 3,
    aes: fixedAes({ color: ACCENT }),
  });
}

export function buildScalePictograms(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of scaleReferencePrimaries()) {
    out[entry.slug] = renderPictogram(scaleBuilder(entry), `rp-sc-${entry.slug}`);
  }
  return out;
}
