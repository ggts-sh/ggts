/** The static charts and the code of the homepage. Only the server load imports this module. */
import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { palmerPenguins } from "@ggts-sh/core/data";
import type { PortableSpec, ThemeName } from "@ggts-sh/spec";

import type { SchemeName } from "$lib/theme-specimens/catalog";
import { themeComparisonChart } from "$lib/theme-specimens/comparison";

import { kyotoChart } from "./kyoto-chart";
import chartJson from "./transfer/chart.json?raw";
import r from "./transfer/chart.R?raw";
import typescript from "./transfer/chart.ts?raw";
import svelte from "./transfer/Chart.svelte?raw";
import react from "./transfer/Chart.tsx?raw";
import { withPenguins } from "./transfer/spec";

registerAll();

/** Each SVG on a page needs its own id prefix. */
function svg(spec: PortableSpec, id: string, width: number, height: number): string {
  return renderToSVGString(spec, { idPrefix: `home-${id}`, width, height });
}

/** The paper color of a chart, for the card around it. */
function paper(chart: string): string {
  const color = /var\(--gg-paper, (#\w+)\)/.exec(chart)?.[1];
  if (color === undefined) throw new Error("The chart has no paper color");
  return color;
}

export function kyotoCharts() {
  const height = { wide: 460, narrow: 360 };
  return {
    height,
    wide: svg(kyotoChart({ narrow: false }), "kyoto-wide", 720, height.wide),
    narrow: svg(kyotoChart({ narrow: true }), "kyoto-narrow", 330, height.narrow),
  };
}

/** One chart, and its code in R and in each surface of ggts. */
export function transferCharts() {
  // `Chart.svelte` is also the live chart, with this height at each width.
  const height = { wide: 480, narrow: 480 };
  const json = withPenguins(chartJson, palmerPenguins);
  const spec = JSON.parse(json) as PortableSpec;
  const wide = svg(spec, "transfer-wide", 620, height.wide);
  return {
    chart: { height, wide, narrow: svg(spec, "transfer-narrow", 330, height.narrow) },
    paper: paper(wide),
    tabs: [
      { label: "R ggplot2", code: r, language: "r" },
      { label: "React", code: react, language: "tsx" },
      { label: "Svelte", code: svelte, language: "svelte" },
      { label: "TypeScript", code: typescript, language: "ts" },
      { label: "Spec JSON", code: json, language: "json" },
    ],
  };
}

const THEMES: readonly { theme: ThemeName; scheme: SchemeName }[] = [
  { theme: "hrbr", scheme: "ipsum" },
  { theme: "economist", scheme: "economist" },
  { theme: "tufte", scheme: "few" },
  { theme: "dark", scheme: "observable10" },
];

export function themeCharts() {
  return THEMES.map(({ theme, scheme }) => {
    const chart = svg(themeComparisonChart(theme, scheme), `theme-${theme}`, 290, 250);
    return { theme, paper: paper(chart), svg: chart };
  });
}
