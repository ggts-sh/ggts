/** The libraries that the competitive matrix measures. */
import type { ScenarioId } from "./scenarios";

export type LibId =
  | "ggsvelte-svg"
  | "ggsvelte-canvas"
  | "d3"
  | "uplot"
  | "chartjs"
  | "echarts"
  | "svelteplot"
  | "layercake"
  | "layercake-canvas"
  | "unovis"
  | "tanstack-svelte"
  | "tanstack-react"
  | "ggsvelte-ggplot"
  | "ggsvelte-react"
  | "ggsvelte-ggplot-lean"
  | "ggsvelte-react-lean"
  | "ggsvelte-ggplot-static"
  | "ggsvelte-react-static"
  | "ggsvelte-full";

export type LibMeta = {
  readonly id: LibId;
  readonly label: string;
  /** Browser paint harness implements this lib. */
  readonly browser: boolean;
  /** Render form factor — the CI relative gate pairs peers with the
   * same-form ggsvelte adapter (svg vs svg, canvas vs canvas). */
  readonly form: "svg" | "canvas";
  /** Component framework that the bundle build must compile. */
  readonly framework?: "svelte" | "react";
  /** Bundle matrix includes this lib. */
  readonly bundle: boolean;
  readonly scenarios: readonly ScenarioId[];
  readonly note: string;
};

/**
 * Competitor set: Svelte peers stay, plus general-purpose canvas/SVG libs from
 * uPlot / LightningChart comparison tables (MIT/open where practical).
 */
export const LIBS: readonly LibMeta[] = [
  {
    id: "ggsvelte-svg",
    label: "ggts SVG (lean)",
    form: "svg",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "Core headless scene + live SVG DOM; no framework host",
  },
  {
    id: "ggsvelte-canvas",
    label: "ggts canvas (lean pipeline)",
    form: "canvas",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries"],
    note: "runPipeline + planStrata + drawStratum (canvas marks; axes still SVG-cost elsewhere)",
  },
  {
    id: "ggsvelte-full",
    label: "ggts full barrel",
    form: "svg",
    browser: false,
    bundle: true,
    scenarios: ["scatter-color"],
    note: "Identity scatter via @ggts-sh/core + registerAll() + @ggts-sh/spec (size ceiling)",
  },
  {
    id: "ggsvelte-ggplot",
    label: "ggts GGPlot (Svelte)",
    form: "svg",
    framework: "svelte",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "Shipped @ggts-sh/svelte GGPlot with spec prop and SVG marks; scatter bundle uses declaration children",
  },
  {
    id: "ggsvelte-react",
    label: "ggts GGPlot (React)",
    form: "svg",
    framework: "react",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "Shipped @ggts-sh/react GGPlot with spec prop and SVG marks",
  },
  {
    id: "ggsvelte-ggplot-lean",
    label: "ggts GGPlot lean (Svelte)",
    form: "svg",
    framework: "svelte",
    browser: false,
    bundle: true,
    scenarios: ["scatter-color"],
    note: "@ggts-sh/svelte/lean GGPlot with point + line children; registers points, lines and default ordinal color",
  },
  {
    id: "ggsvelte-react-lean",
    label: "ggts GGPlot lean (React)",
    form: "svg",
    framework: "react",
    browser: false,
    bundle: true,
    scenarios: ["scatter-color"],
    note: "@ggts-sh/react/lean GGPlot with spec prop; registers points and manual color",
  },
  {
    id: "ggsvelte-ggplot-static",
    label: "ggts GGPlotStatic lean (Svelte)",
    form: "svg",
    framework: "svelte",
    browser: false,
    bundle: true,
    scenarios: ["scatter-color"],
    note: "Same chart as the Svelte lean cell, drawn by GGPlotStatic without the interaction runtime",
  },
  {
    id: "ggsvelte-react-static",
    label: "ggts GGPlotStatic lean (React)",
    form: "svg",
    framework: "react",
    browser: false,
    bundle: true,
    scenarios: ["scatter-color"],
    note: "Same chart as the React lean cell, drawn by GGPlotStatic without the interaction runtime",
  },
  {
    id: "d3",
    label: "raw D3",
    form: "svg",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "d3-scale + d3-axis + d3-selection + d3-shape/array",
  },
  {
    id: "uplot",
    label: "uPlot",
    form: "canvas",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries"],
    note: "Canvas time-series specialist (~50KB); primary external speed bar",
  },
  {
    id: "chartjs",
    label: "Chart.js",
    form: "canvas",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "Widely used canvas generalist",
  },
  {
    id: "echarts",
    label: "Apache ECharts",
    form: "canvas",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "Large generalist (canvas); size + paint upper reference",
  },
  {
    id: "svelteplot",
    label: "SveltePlot",
    form: "svg",
    framework: "svelte",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "Svelte peer — <Plot><Dot>/<Line>/<AreaY>/<BarY> + default axes via components/svelteplot",
  },
  {
    id: "layercake",
    label: "LayerCake",
    form: "svg",
    framework: "svelte",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "Svelte peer — <LayerCake><Svg> + custom marks via components/layercake (no axes: framework ships none)",
  },
  {
    id: "layercake-canvas",
    label: "LayerCake (Canvas)",
    form: "canvas",
    framework: "svelte",
    browser: true,
    bundle: false,
    scenarios: ["scatter-color", "line-multiseries"],
    note: "LayerCake Canvas-layout fast path — one 2D-context draw pass, no per-mark DOM (rebuttal-proofing vs 'SVG-only peer' critique)",
  },
  {
    id: "unovis",
    label: "Unovis",
    form: "svg",
    framework: "svelte",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "Svelte peer (@unovis/svelte + @unovis/ts) — VisXYContainer + VisScatter/VisLine/VisArea/VisStackedBar + VisAxis",
  },
  {
    id: "tanstack-svelte",
    label: "TanStack Charts (Svelte)",
    form: "svg",
    framework: "svelte",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "Svelte peer — defineChart + <Chart> from @tanstack/charts/svelte (dot / lineY / areaY / stacked barY)",
  },
  {
    id: "tanstack-react",
    label: "TanStack Charts (React)",
    form: "svg",
    framework: "react",
    browser: true,
    bundle: true,
    scenarios: ["scatter-color", "line-multiseries", "area-multiseries", "bars-stacked"],
    note: "Generalist — same defineChart grammar through @tanstack/charts/react (default SVG Chart)",
  },
] as const;

export function libSupports(lib: LibMeta, scenario: ScenarioId): boolean {
  return lib.scenarios.includes(scenario);
}
