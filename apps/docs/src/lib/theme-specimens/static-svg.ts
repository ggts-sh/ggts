/** The static charts of the Themes and Palettes pages. */
import { registerAll, renderToSVGString } from "@ggts-sh/core";
import type { ThemeName } from "@ggts-sh/spec";

import type { PaletteRow } from "../catalog/palette-chooser.js";
import type { SchemeName } from "./catalog.js";
import { themeSpecimenChart } from "./comparison.js";
import { paletteChart } from "./palette-chart.js";

registerAll();

/** The multi-feature specimen SVG shared by /themes cards and the Theme Workbench fallback. */
export function themeCardSvg(theme: ThemeName, scheme: SchemeName): string {
  return renderToSVGString(themeSpecimenChart(theme, scheme), {
    width: 480,
    height: 320,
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
