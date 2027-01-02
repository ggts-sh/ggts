/**
 * The code on the Themes page.
 * Kept outside .svelte so the compiler never sees a literal </script> close tag.
 */
import type { ThemeName } from "@ggts-sh/spec";

import type { SchemeName } from "./catalog.js";

const PRICES = `const prices = [
  { year: 1770, index: 79.6, series: "Stocks", period: "1770–1797" },
  { year: 1790, index: 70.8, series: "Stocks", period: "1770–1797" },
  { year: 1770, index: 23.47, series: "Bread", period: "1770–1797" },
  { year: 1790, index: 24.17, series: "Bread", period: "1770–1797" },
  { year: 1770, index: 11.58, series: "Exports", period: "1770–1797" },
  { year: 1790, index: 20.9, series: "Exports", period: "1770–1797" },
  { year: 1800, index: 61.65, series: "Stocks", period: "1798–1824" },
  { year: 1820, index: 68.59, series: "Stocks", period: "1798–1824" },
  { year: 1800, index: 47.1, series: "Bread", period: "1798–1824" },
  { year: 1820, index: 48.39, series: "Bread", period: "1798–1824" },
  { year: 1800, index: 37.59, series: "Exports", period: "1798–1824" },
  { year: 1820, index: 50.18, series: "Exports", period: "1798–1824" },
];
const stocks = prices.filter((row) => row.series === "Stocks");`;

/** Multi-feature specimen with a theme and a palette, in each language. */
export function themeSnippets(theme: ThemeName, scheme: SchemeName) {
  const svelte = `<script lang="ts">
  import {
    FacetWrap,
    GeomArea,
    GeomLine,
    GGPlot,
    Labs,
    ScaleColorDiscrete,
    Theme,
  } from "@ggts-sh/svelte";

  ${PRICES.replaceAll("\n", "\n  ")}
</script>

<GGPlot data={prices} aes={{ x: "year", y: "index" }}>
  <GeomArea data={stocks} alpha={0.16} />
  <GeomLine aes={{ color: "series" }} linewidth={1.8} />
  <FacetWrap field="period" ncol={2} scales="free_x" />
  <ScaleColorDiscrete scheme="${scheme}" />
  <Theme name="${theme}" />
  <Labs
    title="Stocks, bread, and exports"
    subtitle="Britain, 1770 to 1824"
    x="Year"
    y="Index"
    color=""
    caption="Source: Playfair (1824)"
  />
</GGPlot>`;
  const react = `import {
  FacetWrap,
  GeomArea,
  GeomLine,
  GGPlot,
  Labs,
  ScaleColorDiscrete,
  Theme,
} from "@ggts-sh/react";

${PRICES}

export function Chart() {
  return (
    <GGPlot data={prices} aes={{ x: "year", y: "index" }}>
      <GeomArea data={stocks} alpha={0.16} />
      <GeomLine aes={{ color: "series" }} linewidth={1.8} />
      <FacetWrap field="period" ncol={2} scales="free_x" />
      <ScaleColorDiscrete scheme="${scheme}" />
      <Theme name="${theme}" />
      <Labs
        title="Stocks, bread, and exports"
        subtitle="Britain, 1770 to 1824"
        x="Year"
        y="Index"
        color=""
        caption="Source: Playfair (1824)"
      />
    </GGPlot>
  );
}`;
  const typescript = `import { aes, gg } from "@ggts-sh/spec";

${PRICES}

export const chart = gg(prices, aes({ x: "year", y: "index" }))
  .geomArea({ data: stocks, alpha: 0.16 })
  .geomLine({ aes: { color: "series" }, linewidth: 1.8 })
  .facet({ wrap: "period", ncol: 2, scales: "free_x" })
  .scaleColorDiscrete({ scheme: "${scheme}" })
  .theme("${theme}")
  .labs({
    title: "Stocks, bread, and exports",
    subtitle: "Britain, 1770 to 1824",
    x: "Year",
    y: "Index",
    color: "",
    caption: "Source: Playfair (1824)",
  })
  .spec();`;
  return [
    { label: "Svelte", code: svelte, language: "svelte" },
    { label: "React", code: react, language: "tsx" },
    { label: "TypeScript", code: typescript, language: "ts" },
  ];
}
