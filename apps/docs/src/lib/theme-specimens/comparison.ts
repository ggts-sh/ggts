/** Charts drawn with each chart theme for visual comparison on the homepage and Themes page. */
import { aes, gg, scaleColorDiscrete, type ThemeName } from "@ggts-sh/spec";

import type { SchemeName } from "./catalog.js";
import { prices } from "./data.js";

const SPECIMEN_PRICES = prices.map((row) => ({
  ...row,
  period: row.year < 1798 ? "1770–1797" : "1798–1824",
}));

const STOCKS_AREA = SPECIMEN_PRICES.filter((row) => row.series === "Stocks");

/**
 * Contrast overrides for built-in themes whose raw ink falls below WCAG AA
 * (4.5:1) against their resolved panel ground. Values come from each theme's
 * own Solarized palette tones.
 */
export const SPECIMEN_INK_OVERRIDES: Partial<Record<ThemeName, string>> = {
  solarized: "#586e75",
  solarized_2: "#073642",
  solarizeddark: "#93a1a1",
  solarized_2dark: "#93a1a1",
};

/**
 * Tooltip ink override for `solarized`, whose raw `#586e75` on `#eee8d5`
 * tooltipPaper measures 4.39:1. `#073642` (Solarized stripText) reaches 10.61:1.
 */
export const SPECIMEN_TOOLTIP_INK_OVERRIDES: Partial<Record<ThemeName, string>> = {
  solarized: "#073642",
};

/** Compact single-panel chart used by the homepage four-theme contrast strip. */
export function themeComparisonChart(theme: ThemeName, scheme: SchemeName) {
  return gg(prices, aes({ x: "year", y: "index", color: "series" }))
    .geomLine({ linewidth: 1.8 })
    .scales({ ...scaleColorDiscrete({ scheme }), x: { labels: "d" } })
    .guides({ color: { type: "legend", position: "bottom" } })
    .theme(theme)
    .labs({
      title: "Stocks, bread, and exports",
      subtitle: "Britain, 1770 to 1824",
      x: "",
      y: "",
      color: "",
    })
    .spec();
}

/**
 * Multi-feature specimen for /themes cards and the top Theme Workbench.
 * Exercises theme accent (unmapped Stocks area), facet strips (two periods),
 * axis titles, caption, and the selected categorical palette.
 */
export function themeSpecimenChart(theme: ThemeName, scheme: SchemeName) {
  return gg(SPECIMEN_PRICES, aes({ x: "year", y: "index" }))
    .geomArea({ data: STOCKS_AREA, alpha: 0.16 })
    .geomLine({ aes: { color: "series" }, linewidth: 1.8 })
    .facet({ wrap: "period", ncol: 2, scales: "free_x" })
    .scales({ ...scaleColorDiscrete({ scheme }), x: { labels: "d" } })
    .guides({ color: { type: "legend", position: "bottom" } })
    .theme(theme)
    .labs({
      title: "Stocks, bread, and exports",
      subtitle: "Britain, 1770 to 1824",
      x: "Year",
      y: "Index",
      color: "",
      caption: "Source: Playfair (1824)",
    })
    .spec();
}

/**
 * Resolved surface color for a rendered chart SVG: prefers `paper`, falls back
 * to `panel` when `paper` is "none" (such as Solarized), and uses white for
 * canvas-free themes (`void`, `map`, `solid`, `sparkline`).
 */
export function paperOf(svg: string): string {
  const paperRect = /<rect\b[^>]*class="gg-paper"[^>]*>/.exec(svg)?.[0];
  if (paperRect !== undefined) {
    const color = /var\(--gg-paper, (#[\da-fA-F]+)\)/.exec(paperRect)?.[1];
    if (color === undefined) throw new Error("The chart has paper without a color");
    return color;
  }
  const panelRect = /<rect\b[^>]*class="gg-panel-background"[^>]*>/.exec(svg)?.[0];
  const panelColor =
    panelRect === undefined ? undefined : /var\(--gg-panel, (#[\da-fA-F]+)\)/.exec(panelRect)?.[1];
  return panelColor ?? "#ffffff";
}
