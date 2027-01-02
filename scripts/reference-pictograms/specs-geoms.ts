/** Micro-specs for all 49 KNOWN_GEOMS rendered as 30x30px ggts SVG pictograms. */
import type { GeomName } from "../../packages/spec/src/schema-catalog.ts";

import {
  BARS,
  BOX_DATA,
  CLOUD_2D,
  COUNT_CATS,
  DIST,
  GRID_3X3,
  OVERPLOT_PTS,
  PATH_DATA,
  POLY,
  PTS,
  RANGES,
  RIBBON,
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

function geomIcon(name: GeomName, builder: Parameters<typeof renderPictogram>[0]): string {
  return renderPictogram(builder, `rp-g-${name}`);
}

export function buildGeomPictograms(): Record<GeomName, string> {
  const g = geomIcon;
  return {
    point: g(
      "point",
      miniPlot(PTS, { x: "x", y: "y" }).geomPoint({ size: 5.5, aes: fixedAes({ color: ACCENT }) }),
    ),
    line: g(
      "line",
      miniPlot(PTS, { x: "x", y: "y" }).geomLine({ linewidth: 3.5, aes: fixedAes({ color: INK }) }),
    ),
    path: g(
      "path",
      miniPlot(PATH_DATA, { x: "x", y: "y" })
        .geomPath({ linewidth: 3, aes: fixedAes({ color: INK }) })
        .geomPoint({ size: 3.5, aes: fixedAes({ color: ACCENT }) }),
    ),
    col: g("col", miniPlot(BARS, { x: "x", y: "y" }).geomCol({ aes: fixedAes({ fill: ACCENT }) })),
    bar: g("bar", miniPlot(COUNT_CATS, { x: "x" }).geomBar({ aes: fixedAes({ fill: INK }) })),
    histogram: g(
      "histogram",
      miniPlot(DIST, { x: "x" }).geomHistogram({
        bins: 5,
        aes: fixedAes({ fill: INK, color: LINE }),
      }),
    ),
    freqpoly: g(
      "freqpoly",
      miniPlot(DIST, { x: "x" }).geomFreqpoly({
        bins: 5,
        linewidth: 3.2,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    area: g(
      "area",
      miniPlot(PTS, { x: "x", y: "y" })
        .geomArea({ alpha: 0.45, aes: fixedAes({ fill: ACCENT }) })
        .geomLine({ linewidth: 2.5, aes: fixedAes({ color: ACCENT }) }),
    ),
    rule: g(
      "rule",
      miniAxesPlot(PTS, { x: "x", y: "y" })
        .geomRule({ xintercept: 3, linewidth: 3, aes: fixedAes({ color: ACCENT }) })
        .geomRule({ yintercept: 2.8, linewidth: 3, aes: fixedAes({ color: INK }) }),
    ),
    hline: g(
      "hline",
      miniAxesPlot(PTS, { x: "x", y: "y" }).geomHline({
        yintercept: 2.8,
        linewidth: 3.5,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    vline: g(
      "vline",
      miniAxesPlot(PTS, { x: "x", y: "y" }).geomVline({
        xintercept: 3,
        linewidth: 3.5,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    text: g(
      "text",
      miniPlot([{ x: 1, y: 1, label: "Aa" }], { x: "x", y: "y", label: "label" }).geomText({
        size: 32,
        aes: fixedAes({ color: INK }),
      }),
    ),
    label: g(
      "label",
      miniPlot([{ x: 1, y: 1, label: "Ab" }], { x: "x", y: "y", label: "label" }).geomLabel({
        size: 24,
        padding: 4,
        aes: fixedAes({ color: INK, fill: LINE }),
      }),
    ),
    smooth: g(
      "smooth",
      miniPlot(PTS, { x: "x", y: "y" })
        .geomPoint({ size: 3.2, aes: fixedAes({ color: MUTED }) })
        .geomSmooth({
          method: "lm",
          n: 16,
          linewidth: 3,
          se: true,
          alpha: 0.2,
          aes: fixedAes({ color: ACCENT, fill: ACCENT }),
        }),
    ),
    quantile: g(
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
    boxplot: g(
      "boxplot",
      miniPlot(BOX_DATA, { x: "g", y: "y" }).geomBoxplot({
        linewidth: 2,
        aes: fixedAes({ fill: LINE, color: INK }),
      }),
    ),
    density: g(
      "density",
      miniPlot(DIST, { x: "x" }).geomDensity({
        n: 24,
        alpha: 0.45,
        aes: fixedAes({ fill: ACCENT, color: ACCENT }),
      }),
    ),
    errorbar: g(
      "errorbar",
      miniPlot(RANGES, { x: "x", ymin: "ymin", ymax: "ymax" }).geomErrorbar({
        linewidth: 2.5,
        width: 0.45,
        aes: fixedAes({ color: INK }),
      }),
    ),
    linerange: g(
      "linerange",
      miniPlot(RANGES, { x: "x", ymin: "ymin", ymax: "ymax" }).geomLinerange({
        linewidth: 3,
        aes: fixedAes({ color: INK }),
      }),
    ),
    pointrange: g(
      "pointrange",
      miniPlot(RANGES, { x: "x", y: "y", ymin: "ymin", ymax: "ymax" }).geomPointrange({
        linewidth: 2.5,
        size: 4,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    crossbar: g(
      "crossbar",
      miniPlot(RANGES, { x: "x", y: "y", ymin: "ymin", ymax: "ymax" }).geomCrossbar({
        linewidth: 2,
        aes: fixedAes({ fill: LINE, color: INK }),
      }),
    ),
    rect: g(
      "rect",
      miniPlot(
        [
          { xmin: 0.5, xmax: 2.2, ymin: 0.5, ymax: 2.5 },
          { xmin: 2.5, xmax: 4.5, ymin: 1.5, ymax: 4.2 },
        ],
        { xmin: "xmin", xmax: "xmax", ymin: "ymin", ymax: "ymax" },
      ).geomRect({ linewidth: 1.8, aes: fixedAes({ fill: ACCENT, color: INK }) }),
    ),
    tile: g(
      "tile",
      miniPlot(GRID_3X3, { x: "x", y: "y", fill: "v" })
        .geomTile()
        .scaleFillGradient({ low: LINE, high: ACCENT }),
    ),
    raster: g(
      "raster",
      miniPlot(GRID_3X3, { x: "x", y: "y", fill: "v" })
        .geomRaster()
        .scaleFillGradient({ low: LINE, high: INK }),
    ),
    ribbon: g(
      "ribbon",
      miniPlot(RIBBON, { x: "x", ymin: "ymin", ymax: "ymax" }).geomRibbon({
        alpha: 0.55,
        aes: fixedAes({ fill: ACCENT }),
      }),
    ),
    segment: g(
      "segment",
      miniPlot(
        [
          { x: 1, y: 1, xend: 3, yend: 3 },
          { x: 2, y: 4, xend: 4.5, yend: 2 },
        ],
        { x: "x", y: "y", xend: "xend", yend: "yend" },
      ).geomSegment({ linewidth: 3.5, aes: fixedAes({ color: ACCENT }) }),
    ),
    count: g(
      "count",
      miniPlot(OVERPLOT_PTS, { x: "x", y: "y" })
        .geomCount({ aes: fixedAes({ color: ACCENT }) })
        .scaleSizeContinuous({ range: [4, 10] }),
    ),
    violin: g(
      "violin",
      miniPlot(BOX_DATA, { x: "g", y: "y" }).geomViolin({
        n: 20,
        linewidth: 2,
        aes: fixedAes({ fill: ACCENT, color: INK }),
      }),
    ),
    function: g(
      "function",
      miniPlot([{ x: -2 }, { x: 2 }], { x: "x" }).geomFunction({
        fun: "dnorm",
        n: 24,
        linewidth: 3.2,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    polygon: g(
      "polygon",
      miniPlot(POLY, { x: "x", y: "y", group: "g" }).geomPolygon({
        linewidth: 2,
        aes: fixedAes({ fill: ACCENT, color: INK }),
      }),
    ),
    hex: g(
      "hex",
      miniPlot(CLOUD_2D, { x: "x", y: "y" })
        .geomHex({ bins: 4 })
        .scaleFillGradient({ low: LINE, high: ACCENT }),
    ),
    bin_2d: g(
      "bin_2d",
      miniPlot(CLOUD_2D, { x: "x", y: "y" })
        .geomBin2d({ bins: 3 })
        .scaleFillGradient({ low: LINE, high: INK }),
    ),
    abline: g(
      "abline",
      miniAxesPlot(PTS, { x: "x", y: "y" }).geomAbline({
        slope: 0.85,
        intercept: 0.3,
        linewidth: 3.5,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    curve: g(
      "curve",
      miniPlot([{ x: 0.5, y: 0.5, xend: 4.5, yend: 4.5 }], {
        x: "x",
        y: "y",
        xend: "xend",
        yend: "yend",
      }).geomCurve({ curvature: 0.5, linewidth: 3.2, aes: fixedAes({ color: ACCENT }) }),
    ),
    contour: g(
      "contour",
      miniPlot(GRID_3X3, { x: "x", y: "y", z: "v" }).geomContour({
        linewidth: 2,
        aes: fixedAes({ color: INK }),
      }),
    ),
    density_2d: g(
      "density_2d",
      miniPlot(CLOUD_2D, { x: "x", y: "y" }).geomDensity2d({
        n: 12,
        bins: 4,
        linewidth: 2,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    density_2d_filled: g(
      "density_2d_filled",
      miniPlot(CLOUD_2D, { x: "x", y: "y" })
        .geomDensity2dFilled({ bins: 4 })
        .scaleFillGradient({ low: LINE, high: ACCENT }),
    ),
    dotplot: g(
      "dotplot",
      miniPlot(DIST, { x: "x" }).geomDotplot({ binwidth: 0.7, aes: fixedAes({ fill: ACCENT }) }),
    ),
    map: g(
      "map",
      miniPlot([{ id: "a", v: 2 }], { map_id: "id", fill: "v" })
        .geomMap({
          map: { values: POLY.map((p) => ({ id: "a", x: p.x, y: p.y })) },
          linewidth: 2,
          aes: fixedAes({ color: INK }),
        })
        .scaleFillGradient({ low: ACCENT, high: ACCENT }),
    ),
    sf: g(
      "sf",
      miniPlot(SF_DATA, { geometry: "geometry" }).geomSf({
        linewidth: 2,
        aes: fixedAes({ fill: ACCENT, color: INK }),
      }),
    ),
    sf_text: g(
      "sf_text",
      miniPlot(SF_DATA, { geometry: "geometry", label: "label" })
        .geomSf({ linewidth: 1.5, aes: fixedAes({ fill: LINE, color: MUTED }) })
        .geomSfText({ size: 22, aes: fixedAes({ color: INK }) }),
    ),
    sf_label: g(
      "sf_label",
      miniPlot(SF_DATA, { geometry: "geometry", label: "label" })
        .geomSf({ linewidth: 1.5, aes: fixedAes({ fill: LINE, color: MUTED }) })
        .geomSfLabel({ size: 18, padding: 2, aes: fixedAes({ color: INK, fill: LINE }) }),
    ),
    blank: g(
      "blank",
      miniAxesPlot(
        [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
        { x: "x", y: "y" },
      ).geomBlank(),
    ),
    jitter: g(
      "jitter",
      miniPlot(
        [
          { x: "a", y: 1.5 },
          { x: "a", y: 2.2 },
          { x: "a", y: 3.1 },
          { x: "b", y: 1.9 },
          { x: "b", y: 2.8 },
          { x: "b", y: 3.6 },
        ],
        { x: "x", y: "y" },
      ).geomJitter({
        width: 0.25,
        height: 0.1,
        seed: 3,
        size: 4,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    spoke: g(
      "spoke",
      miniPlot(
        [
          { x: 1, y: 1, angle: 0.5, radius: 1.4 },
          { x: 2.5, y: 1.5, angle: 1.4, radius: 1.6 },
          { x: 4, y: 1, angle: 2.4, radius: 1.4 },
        ],
        { x: "x", y: "y", angle: "angle", radius: "radius" },
      ).geomSpoke({ linewidth: 3, aes: fixedAes({ color: ACCENT }) }),
    ),
    rug: g(
      "rug",
      miniPlot(DIST.slice(0, 10), { x: "x", y: "x" }).geomRug({
        sides: "bl",
        linewidth: 2,
        aes: fixedAes({ color: INK }),
      }),
    ),
    step: g(
      "step",
      miniPlot(PTS, { x: "x", y: "y" }).geomStep({
        linewidth: 3.2,
        aes: fixedAes({ color: ACCENT }),
      }),
    ),
    qq: g(
      "qq",
      miniPlot(DIST, { sample: "x" }).geomQq({ size: 3.2, aes: fixedAes({ color: INK }) }),
    ),
    qq_line: g(
      "qq_line",
      miniPlot(DIST, { sample: "x" })
        .geomQq({ size: 2.8, aes: fixedAes({ color: MUTED }) })
        .geomQqLine({ linewidth: 2.5, aes: fixedAes({ color: ACCENT }) }),
    ),
  };
}
