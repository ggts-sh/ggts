/**
 * Selected SVG comparisons drawn with the headless renderer.
 * The generator reads a committed measurement snapshot; bars sort by
 * measured time, fastest first.
 */
import { registerAll, renderToSVGString, runPipeline } from "@ggts-sh/core";

// Headless full-grammar rendering (#1420): explicit opt-in.
registerAll();

import type { PortableSpec, ThemeSpec } from "@ggts-sh/spec";
import { validate } from "@ggts-sh/spec";

import { FONT_METRICS } from "../../../../../packages/core/src/layout/font-metrics.js";
import { MetricsTableMeasurer } from "../../../../../packages/core/src/layout/measure.js";

export type BenchmarkMode = "light" | "dark";

interface BenchmarkColors {
  readonly paper: string;
  readonly frame: string;
  readonly ink: string;
  readonly mutedInk: string;
  /** The ggts bar. */
  readonly subject: string;
  readonly peer: string;
}

/**
 * An SVG in an `<img>` cannot read the page's CSS, so each mode is a separate
 * file with its own colors. All but `peer` match the docs shell tokens
 * (`paper` is `--site-card`).
 */
export const BENCHMARK_COLORS: Readonly<Record<BenchmarkMode, BenchmarkColors>> = {
  light: {
    paper: "#fcfbf8",
    frame: "#dedad0",
    ink: "#1c2026",
    mutedInk: "#545b66",
    subject: "#0f6b7a",
    peer: "#cbc8bf",
  },
  dark: {
    paper: "#1d2026",
    frame: "#30353d",
    ink: "#edebe6",
    mutedInk: "#a8aeb7",
    subject: "#5cc2d1",
    peer: "#555b65",
  },
};

/**
 * Space between the frame and the chart. The chart keeps some room of its own
 * beside the library labels and below the last bar, so these numbers differ to
 * make the visible space the same on all four sides.
 */
const FRAME_INSET = { top: 16, right: 8, bottom: 0, left: 18 };
const FRAME_RADIUS = 2;
/** Space between a bar and the text on each side of it. */
const LABEL_GAP = 7;
/** Space after the longest value label; in the grid, the next panel starts there. */
const LABEL_END_GAP = 8;
const LABEL_SIZE = 13;
const SINGLE_BAR_WIDTH = 0.68;
const GRID_BAR_WIDTH = 0.6;
/** The x position that the renderer gives a y-axis label when ticks are hidden. */
const RENDERED_AXIS_LABEL_X = -3;

function benchmarkTheme(mode: BenchmarkMode): ThemeSpec {
  const colors = BENCHMARK_COLORS[mode];
  return {
    // Both modes start from one theme, so only the colors differ.
    name: "light",
    paper: colors.paper,
    panel: colors.paper,
    ink: colors.ink,
    subtitleColor: colors.mutedInk,
    axisText: colors.ink,
    axisTextSize: LABEL_SIZE,
    stripText: colors.ink,
    stripFill: "transparent",
    grid: "transparent",
    panelBorder: "transparent",
    ticksY: false,
  };
}

export interface BenchmarkBar {
  /** Display name on the band axis, e.g. "ggsvelte". */
  readonly lib: string;
  readonly value: number;
  readonly kind: "ggsvelte" | "peer";
  /** Rendered value label at the bar end, e.g. "75.5 ms". */
  readonly label: string;
}

export interface BenchmarkChartInput {
  readonly id: string;
  /** Bars in any order — the band domain is derived from `value`. */
  readonly bars: readonly BenchmarkBar[];
  /** Plot title drawn above the panel (self-describes README <img> embeds). */
  readonly title: string;
  /** Plot subtitle under the title (e.g. "Cold-mount milliseconds · lower is better"). */
  readonly subtitle: string;
  /** Accessible summary baked into the SVG aria-label and <title>. */
  readonly ariaLabel: string;
}

/** One panel of the grid. */
export interface BenchmarkPanel {
  readonly chart: BenchmarkChartInput;
  readonly facetLabel: string;
}

export const BENCHMARK_GRID = { id: "core-svg-grid", width: 720, height: 370 };

export function benchmarkFilename(id: string, mode: BenchmarkMode): string {
  return `bench-${id}${mode === "dark" ? "-dark-site" : ""}.svg`;
}

/** Library names in ascending mount time. Ties break on the library name. */
function libsByAscendingValue(bars: readonly BenchmarkBar[]): readonly string[] {
  return bars
    .toSorted((a, b) => a.value - b.value || a.lib.localeCompare(b.lib))
    .map((bar) => bar.lib);
}

/**
 * Horizontal bar chart spec (coord flip): lower-is-better time benchmarks.
 * The quantitative axis is hidden (guides y none) — bar-end labels carry the
 * values, like bun's bundler chart. The title and subtitle identify the
 * workload on the homepage tab.
 */
export function benchmarkChartSpec(
  input: BenchmarkChartInput,
  mode: BenchmarkMode = "light",
): PortableSpec {
  return {
    ...benchmarkBarsSpec(libsByAscendingValue(input.bars), mode, SINGLE_BAR_WIDTH),
    data: { values: input.bars.map((bar) => ({ ...bar })) },
    labs: { title: input.title, subtitle: input.subtitle, x: "" },
    theme: { ...benchmarkTheme(mode), titlePosition: "plot" },
  };
}

/** Bars start at the panel edge. `room` is the space past the longest bar. */
function timeScale(room: number): NonNullable<NonNullable<PortableSpec["scales"]>["y"]> {
  return { type: "linear", zero: true, nice: false, expand: { mult: [0, room] } };
}

function benchmarkBarsSpec(
  libs: readonly string[],
  mode: BenchmarkMode,
  barWidth = GRID_BAR_WIDTH,
): PortableSpec {
  const colors = BENCHMARK_COLORS[mode];
  return {
    aes: { x: { field: "lib" }, y: { field: "value" } },
    layers: [
      {
        geom: "col",
        aes: { fill: { field: "kind" } },
        params: { width: barWidth },
      },
      {
        geom: "text",
        aes: { label: { field: "label" } },
        // Under coord flip, pre-flip dy pushes the label past the bar end.
        params: { anchor: "start", dx: 0, dy: -LABEL_GAP, size: LABEL_SIZE },
      },
    ],
    scales: {
      // Coord flip paints the first band at the bottom.
      x: { type: "band", domain: [...libs], reverse: true },
      y: timeScale(0),
      fill: {
        type: "manual",
        domain: ["ggsvelte", "peer"],
        range: [colors.subject, colors.peer],
      },
    },
    coord: { type: "flip" },
    guides: { fill: { type: "none" }, y: { type: "none" } },
    theme: benchmarkTheme(mode),
  };
}

export function benchmarkGridSpec(
  panels: readonly BenchmarkPanel[],
  libs: readonly string[],
  mode: BenchmarkMode = "light",
): PortableSpec {
  return {
    ...benchmarkBarsSpec(libs, mode),
    data: {
      values: panels.flatMap(({ chart, facetLabel }) =>
        chart.bars.map((bar) => ({ ...bar, workload: facetLabel })),
      ),
    },
    facet: {
      wrap: { field: "workload", levels: panels.map((panel) => panel.facetLabel) },
      ncol: 2,
      // Free scales let each workload train its own time axis and draw the
      // library labels in both columns. The pinned library domain keeps the order.
      scales: "free",
    },
    labs: {
      title: "SVG chart benchmarks",
      subtitle: "Median time including paint · Lower is better",
      x: "",
    },
    theme: { ...benchmarkTheme(mode), stripSize: 13, stripWeight: 650 },
  };
}

const measurer = new MetricsTableMeasurer(FONT_METRICS);

/**
 * The part of the time axis past the longest bar, as a share of that bar, that
 * fits every value label in the panel.
 */
function labelRoom(charts: readonly BenchmarkChartInput[], panelWidth: number): number {
  const rooms = charts.flatMap(({ bars }) => {
    const longest = Math.max(...bars.map((bar) => bar.value));
    return bars.map((bar) => {
      const label = LABEL_GAP + measurer.measureWidth(bar.label, LABEL_SIZE) + LABEL_END_GAP;
      return (panelWidth * (bar.value / longest)) / (panelWidth - label) - 1;
    });
  });
  return Math.max(0, ...rooms);
}

export function benchmarkGridLabel(panels: readonly BenchmarkPanel[]): string {
  return `SVG chart benchmarks. Median time including paint. Lower is better. ${panels
    .map(
      ({ chart, facetLabel }) =>
        `${facetLabel}. ${chart.bars.map((bar) => `${bar.lib} ${bar.label}`).join(", ")}.`,
    )
    .join(" ")}`;
}

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Validate (the agent contract, dogfooded) and render to a standalone SVG
 * with a descriptive accessible name. Throws on any validation error so a
 * broken chart can never reach the homepage.
 */
export function benchmarkChartSvg(
  input: BenchmarkChartInput,
  options: BenchmarkSvgOptions,
): string {
  return renderBenchmarkSvg(
    benchmarkChartSpec(input, options.mode),
    [input],
    input.id,
    input.ariaLabel,
    options,
  );
}

export function benchmarkGridSvg(
  panels: readonly BenchmarkPanel[],
  libs: readonly string[],
  mode: BenchmarkMode,
): string {
  const svg = renderBenchmarkSvg(
    benchmarkGridSpec(panels, libs, mode),
    panels.map((panel) => panel.chart),
    BENCHMARK_GRID.id,
    benchmarkGridLabel(panels),
    { ...BENCHMARK_GRID, mode },
  );
  // Start each panel title at its bars.
  return replaceIn(
    svg,
    /(<g class="gg-strip"[^>]*><rect [^>]*\/><text) x="[^"]*"([^>]*) text-anchor="middle"/g,
    '$1 x="0"$2 text-anchor="start"',
  );
}

interface BenchmarkSvgOptions {
  readonly width: number;
  readonly height: number;
  readonly mode: BenchmarkMode;
}

function renderBenchmarkSvg(
  spec: PortableSpec,
  charts: readonly BenchmarkChartInput[],
  id: string,
  ariaLabel: string,
  { width, height, mode }: BenchmarkSvgOptions,
): string {
  const size = {
    width: width - FRAME_INSET.left - FRAME_INSET.right,
    height: height - FRAME_INSET.top - FRAME_INSET.bottom,
  };
  const checked = (candidate: PortableSpec): PortableSpec => {
    const result = validate(candidate);
    if (result.ok) return candidate;
    const first = result.errors[0];
    throw new Error(
      `benchmark chart "${id}" failed validation: ${first?.code} at ${first?.path}: ${first?.message}`,
    );
  };
  // The time axis has no guide, so its expansion does not change the panel width.
  const { scene } = runPipeline(checked(spec), size);
  const room = labelRoom(charts, Math.min(...scene.panels.map((panel) => panel.width)));
  const svg = renderToSVGString(
    checked({
      ...spec,
      scales: {
        ...spec.scales,
        y: timeScale(room),
      },
    }),
    size,
  );
  return framed(svg, { width, height }, BENCHMARK_COLORS[mode], escapeXml(ariaLabel));
}

function replaceIn(source: string, pattern: RegExp, next: string): string {
  if (source.search(pattern) < 0) throw new Error(`benchmark SVG has no match for ${pattern}`);
  return source.replace(pattern, next);
}

/**
 * Replace the chart's own paper with a bordered card, and give the library
 * labels the same gap as the value labels.
 */
function framed(
  svg: string,
  { width, height }: { readonly width: number; readonly height: number },
  colors: BenchmarkColors,
  label: string,
): string {
  const { left, top } = FRAME_INSET;
  const card = `<rect class="bench-frame" x="${0.5 - left}" y="${0.5 - top}" width="${width - 1}" height="${height - 1}" rx="${FRAME_RADIUS}" fill="${colors.paper}" stroke="${colors.frame}" vector-effect="non-scaling-stroke"/>`;
  let out = replaceIn(
    svg,
    / width="[^"]*" height="[^"]*" viewBox="[^"]*"/,
    ` width="${width}" height="${height}" viewBox="${-left} ${-top} ${width} ${height}"`,
  );
  out = replaceIn(out, /aria-label="[^"]*"/, `aria-label="${label}"`);
  out = replaceIn(out, /<title>[^<]*<\/title>/, `<title>${label}</title>`);
  out = replaceIn(out, /<rect class="gg-paper"[^>]*\/>/, card);
  return replaceIn(
    out,
    new RegExp(`<text x="${RENDERED_AXIS_LABEL_X}" `, "g"),
    `<text x="${-LABEL_GAP}" `,
  );
}
