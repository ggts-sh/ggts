/** One chart, drawn with each chart theme, so that a reader can compare the themes. */
import { aes, gg, scaleColorDiscrete, type ThemeName } from "@ggts-sh/spec";

import type { SchemeName } from "./catalog.js";
import { temperaturesKeyed } from "./data.js";

const PRICES = temperaturesKeyed.map(({ city, month, temp }) => ({
  series: city.replace("Price of ", "").replace(/^./, (first) => first.toUpperCase()),
  year: month,
  index: temp,
}));

export function themeComparisonChart(theme: ThemeName, scheme: SchemeName) {
  return gg(PRICES, aes({ x: "year", y: "index", color: "series" }))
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
