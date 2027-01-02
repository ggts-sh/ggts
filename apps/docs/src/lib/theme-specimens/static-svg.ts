/** The static charts of the Themes and Palettes pages. */
import { registerAll, renderToSVGString } from "@ggts-sh/core";
import type { ThemeName } from "@ggts-sh/spec";

import type { PaletteRow } from "../catalog/palette-chooser.js";
import type { SchemeName } from "./catalog.js";
import { themeComparisonChart } from "./comparison.js";
import { paletteChart } from "./palette-chart.js";

registerAll();

/** The chart on the card of a theme. */
export function themeCardSvg(theme: ThemeName, scheme: SchemeName): string {
  return renderToSVGString(themeComparisonChart(theme, scheme), {
    width: 400,
    height: 280,
    idPrefix: `theme-${theme}`,
  });
}

/** The chart that the Palettes page shows before the chart code loads. */
export function paletteSvg(row: PaletteRow): string {
  return renderToSVGString(paletteChart({ row, reverse: false, paper: "light" }), {
    width: 544,
    height: 380,
    idPrefix: `palette-${row.name}`,
  });
}
