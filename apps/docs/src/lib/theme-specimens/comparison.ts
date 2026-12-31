/** One chart, drawn with each chart theme, so that a reader can compare the themes. */
import { aes, gg, scaleColorDiscrete, type ThemeName } from "@ggts-sh/spec";

import type { SchemeName } from "./catalog.js";
import { prices } from "./data.js";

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

/** The paper color of an SVG chart, for the card around it. A theme without paper gets white. */
export function paperOf(svg: string): string {
  if (!svg.includes('class="gg-paper"')) return "#ffffff";
  const color = /var\(--gg-paper, (#\w+)\)/.exec(svg)?.[1];
  if (color === undefined) throw new Error("The chart has paper without a color");
  return color;
}
