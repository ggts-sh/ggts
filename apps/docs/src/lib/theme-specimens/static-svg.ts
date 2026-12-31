/**
 * The static charts of the Themes and Palettes pages. The live charts load when the
 * reader asks for one, because the chart code blocks the page for some time.
 */
import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { aes, gg, type ThemeName } from "@ggts-sh/spec";

import type { SchemeName } from "./catalog.js";
import { themeComparisonChart } from "./comparison.js";
import { grid } from "./data.js";
import { paletteSpecimenChart } from "./palette-bars.js";

registerAll();

/** Matches packages/svelte DEFAULT_PLOT_WIDTH_PX and docs .plot-panel max. */
const DOCS_STATIC_PLOT_WIDTH_PX = 832;

const cache = new Map<string, string>();

/**
 * One specimen page inlines many headless shells. SVG ids are document-scoped,
 * so every shell namespaces its clip/ramp ids with `idPrefix` (#1902).
 */
const shellIdPrefix = (key: string): string => `s${key}`;

/** The chart on the card of a theme. */
export function themeCardSvg(theme: ThemeName, scheme: SchemeName): string {
  return renderToSVGString(themeComparisonChart(theme, scheme), {
    width: 400,
    height: 280,
    idPrefix: `theme-${theme}`,
  });
}

export function paletteSpecimenStaticSvg(input: {
  readonly scheme: SchemeName;
  readonly capacity: number;
  readonly reverse: boolean;
  readonly paperTheme: ThemeName;
  readonly width?: number;
  readonly height?: number;
}): string {
  const chart = paletteSpecimenChart(input.capacity);
  const width = input.width ?? DOCS_STATIC_PLOT_WIDTH_PX;
  const height = input.height ?? chart.height;
  const key = `palette:${input.scheme}:${String(input.capacity)}:${String(input.reverse)}:${input.paperTheme}:${String(width)}x${String(height)}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let builder = gg(chart.rows, aes({ x: "category", y: "value", fill: "category" }))
    .geomCol({ width: 0.75 })
    .scales({
      fill: { type: "ordinal", scheme: input.scheme, reverse: input.reverse },
    })
    .guides({ fill: { type: "none" } })
    .theme(input.paperTheme)
    .labs({
      title: chart.title,
      x: chart.x,
      y: chart.y,
    });
  if (chart.flip) {
    builder = builder.coord("flip");
  }
  const spec = builder.spec();
  const svg = renderToSVGString(spec, { width, height, idPrefix: shellIdPrefix(key) });
  cache.set(key, svg);
  return svg;
}

/** Sequential Macdonell raster — static shell before SequentialColorLabLive hydrates. */
export function sequentialRasterStaticSvg(input: {
  readonly label: string;
  readonly scale: import("@ggts-sh/spec").ColorScaleSpec;
  readonly width?: number;
  readonly height?: number;
}): string {
  const width = input.width ?? DOCS_STATIC_PLOT_WIDTH_PX;
  const height = input.height ?? 360;
  const key = `seq:${input.label}:${JSON.stringify(input.scale)}:${String(width)}x${String(height)}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const spec = gg(grid, aes({ x: "x", y: "y", fill: "z" }))
    .geomRaster()
    .scales({ fill: input.scale })
    .theme("light")
    .labs({
      title: `${input.label} Macdonell counts`,
      x: "Finger index",
      y: "Height index",
      fill: "Men",
    })
    .spec();
  const svg = renderToSVGString(spec, { width, height, idPrefix: shellIdPrefix(key) });
  cache.set(key, svg);
  return svg;
}
