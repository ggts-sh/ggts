/** Static SVG text of the homepage charts. Only the server load imports this module. */
import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { palmerPenguins } from "@ggts-sh/core/data";
import type { PortableSpec, ThemeName } from "@ggts-sh/spec";

import type { SchemeName } from "$lib/theme-specimens/catalog";
import { themeComparisonChart } from "$lib/theme-specimens/comparison";

import { kyotoChart } from "./kyoto-chart";
import transferSpec from "./transfer/chart.json";

registerAll();

/** Each SVG on a page needs its own id prefix. */
function svg(spec: PortableSpec, id: string, width: number, height: number): string {
  return renderToSVGString(spec, { idPrefix: `home-${id}`, width, height });
}

export function kyotoCharts() {
  return {
    wide: svg(kyotoChart({ narrow: false }), "kyoto-wide", 720, 460),
    narrow: svg(kyotoChart({ narrow: true }), "kyoto-narrow", 330, 360),
  };
}

export function transferCharts() {
  const spec = {
    ...transferSpec,
    datasets: { palmerPenguins: { values: palmerPenguins } },
  } as unknown as PortableSpec;
  return {
    wide: svg(spec, "transfer-wide", 620, 480),
    narrow: svg(spec, "transfer-narrow", 330, 480),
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
    const paper = /var\(--gg-paper, (#\w+)\)/.exec(chart)?.[1];
    if (paper === undefined) throw new Error(`The ${theme} theme has no paper color`);
    return { theme, paper, svg: chart };
  });
}
