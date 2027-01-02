/** The static charts and the code of the homepage. Only the server load imports this module. */
import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { palmerPenguins } from "@ggts-sh/core/data";
import type { PortableSpec, ThemeName } from "@ggts-sh/spec";

import type { SchemeName } from "$lib/theme-specimens/catalog";
import { paperOf, themeComparisonChart } from "$lib/theme-specimens/comparison";

import { kyotoChart } from "./kyoto-chart";
import chartJson from "./transfer/chart.json?raw";
import r from "./transfer/chart.R?raw";
import typescript from "./transfer/chart.ts?raw";
import svelte from "./transfer/Chart.svelte?raw";
import react from "./transfer/Chart.tsx?raw";
import { parseTransferSpec, withPenguins } from "./transfer/spec";

registerAll();

/** Each SVG on a page needs its own id prefix. */
function svg(spec: PortableSpec, id: string, width: number, height: number): string {
  return renderToSVGString(spec, { idPrefix: `home-${id}`, width, height });
}

export function kyotoCharts() {
  const sizes = {
    wide: { width: 1240, height: 460 },
    narrow: { width: 343, height: 340 },
  };
  return {
    sizes,
    wide: svg(kyotoChart({ narrow: false }), "kyoto-wide", sizes.wide.width, sizes.wide.height),
    narrow: svg(
      kyotoChart({ narrow: true }),
      "kyoto-narrow",
      sizes.narrow.width,
      sizes.narrow.height,
    ),
  };
}

/** One chart, and its code in each ggts surface plus R ggplot2. */
export function transferCharts() {
  const sizes = {
    wide: { width: 680, height: 430 },
    narrow: { width: 343, height: 380 },
  };
  const json = withPenguins(chartJson, palmerPenguins);
  const spec = parseTransferSpec(chartJson, palmerPenguins);
  const wide = svg(spec, "transfer-wide", sizes.wide.width, sizes.wide.height);
  return {
    chart: {
      sizes,
      wide,
      narrow: svg(spec, "transfer-narrow", sizes.narrow.width, sizes.narrow.height),
    },
    tabs: [
      { label: "React", code: react, language: "tsx" },
      { label: "Svelte", code: svelte, language: "svelte" },
      { label: "TypeScript", code: typescript, language: "ts" },
      { label: "Spec JSON", code: json, language: "json" },
      { label: "R ggplot2", code: r, language: "r" },
    ],
  };
}

const THEMES: readonly { theme: ThemeName; scheme: SchemeName }[] = [
  { theme: "economist", scheme: "economist" },
  { theme: "tufte", scheme: "few" },
  { theme: "hrbr", scheme: "ipsum" },
  { theme: "dark", scheme: "observable10" },
];

export function themeCharts() {
  return THEMES.map(({ theme, scheme }) => {
    const chart = svg(themeComparisonChart(theme, scheme), `theme-${theme}`, 290, 250);
    return { theme, paper: paperOf(chart), svg: chart };
  });
}
