/**
 * The code on the Themes and Palettes pages.
 * Kept outside .svelte so the compiler never sees a literal </script> close tag.
 */
import type { ThemeName } from "@ggts-sh/spec";

import type { SchemeName } from "./catalog.js";

export const SEQUENTIAL_RASTER_SNIPPET = `<script lang="ts">
  import { GeomRaster, GGPlot, Labs, Scale } from "@ggts-sh/svelte";

  // Macdonell man-count grid (48 cells in the live demos).
  const grid = [
    { x: 0, y: 0, z: 12 },
    { x: 1, y: 0, z: 28 },
    { x: 2, y: 0, z: 41 },
    // …
  ];
</script>

<GGPlot
  data={grid}
  aes={{ x: "x", y: "y", fill: "z" }}
  height={400}
>
  <Scale
    value={{
      fill: { type: "sequential", scheme: "viridis" },
      // reverse: true
      // domain: [15, 40]  // pin inside actual man counts
      // range: ["#2d1e2f", "#3d5a80", "#e76f51"]
    }}
  />
  <Labs title="Macdonell stature × finger counts" x="Finger index" y="Height index" />
  <GeomRaster />
</GGPlot>`;

const PRICES = `const prices = [
  { year: 1800, index: 62, series: "Stocks" },
  { year: 1820, index: 69, series: "Stocks" },
  { year: 1800, index: 47, series: "Bread" },
  { year: 1820, index: 48, series: "Bread" },
  { year: 1800, index: 38, series: "Exports" },
  { year: 1820, index: 50, series: "Exports" },
];`;

/** One chart with a theme and a palette, in each language. */
export function themeSnippets(theme: ThemeName, scheme: SchemeName) {
  const svelte = `<script lang="ts">
  import { GeomLine, GGPlot, Labs, ScaleColorDiscrete, Theme } from "@ggts-sh/svelte";

  ${PRICES.replaceAll("\n", "\n  ")}
</script>

<GGPlot data={prices} aes={{ x: "year", y: "index", color: "series" }}>
  <GeomLine />
  <ScaleColorDiscrete scheme="${scheme}" />
  <Theme name="${theme}" />
  <Labs title="Stocks, bread, and exports" />
</GGPlot>`;
  const react = `import { GeomLine, GGPlot, Labs, ScaleColorDiscrete, Theme } from "@ggts-sh/react";

${PRICES}

export function Chart() {
  return (
    <GGPlot data={prices} aes={{ x: "year", y: "index", color: "series" }}>
      <GeomLine />
      <ScaleColorDiscrete scheme="${scheme}" />
      <Theme name="${theme}" />
      <Labs title="Stocks, bread, and exports" />
    </GGPlot>
  );
}`;
  const typescript = `import { aes, gg } from "@ggts-sh/spec";

${PRICES}

export const chart = gg(prices, aes({ x: "year", y: "index", color: "series" }))
  .geomLine()
  .scaleColorDiscrete({ scheme: "${scheme}" })
  .theme("${theme}")
  .labs({ title: "Stocks, bread, and exports" })
  .spec();`;
  return [
    { label: "Svelte", code: svelte, language: "svelte" },
    { label: "React", code: react, language: "tsx" },
    { label: "TypeScript", code: typescript, language: "ts" },
  ];
}
