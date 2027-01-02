/** Selected homepage comparisons and committed artifact consistency. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "bun:test";

import { benchmarkChartSrc } from "../apps/docs/src/lib/benchmarks/asset-url.ts";
import {
  benchmarkChartSpec,
  benchmarkChartSvg,
  benchmarkGridLabel,
} from "../apps/docs/src/lib/benchmarks/charts.ts";
import { FONT_METRICS } from "../packages/core/src/layout/font-metrics.ts";
import { MetricsTableMeasurer } from "../packages/core/src/layout/measure.ts";
import { readmeSource } from "./benchmark-charts/projection";
import { buildCards } from "./benchmark-charts/cards";
import {
  readSnapshot,
  validateSnapshot,
  type BrowserResults,
  type PublishedSnapshot,
} from "./benchmark-charts/results";
import { LIBS, libSupports } from "../benchmarks/competitive/libraries";
import { CASES } from "../benchmarks/competitive/scenarios";
import { BENCHMARK_CHART_CARDS } from "../apps/docs/src/lib/generated/benchmark-charts.ts";

const measurer = new MetricsTableMeasurer(FONT_METRICS);
const GRID_FILE = "bench-core-svg-grid.svg";
const GRID_DARK_FILE = "bench-core-svg-grid-dark-site.svg";
const STATIC_BENCHMARKS = join(import.meta.dir, "..", "apps", "docs", "static", "benchmarks");

/** Tick titles from top to bottom (`translate(0, y)` on `.gg-tick`). */
function tickTitlesTopToBottom(svg: string): readonly string[] {
  return [...svg.matchAll(/transform="translate\(0,([0-9.]+)\)"><title>([^<]*)<\/title>/g)]
    .map((match) => ({ y: Number(match[1]), title: match[2]! }))
    .toSorted((a, b) => a.y - b.y)
    .map((tick) => tick.title);
}

function bandX(spec: ReturnType<typeof benchmarkChartSpec>) {
  const x = spec.scales?.x;
  if (x === undefined) {
    throw new Error("benchmark spec is missing scales.x");
  }
  return x;
}

describe("benchmarkChartSpec band order", () => {
  it("pins the x-band domain by ascending value so the fastest bar is on top after coord flip", () => {
    const spec = benchmarkChartSpec({
      id: "order-test",
      bars: [
        { lib: "LayerCake", value: 54.7, kind: "peer", label: "54.7 ms" },
        { lib: "TanStack", value: 51.2, kind: "peer", label: "51.2 ms" },
        { lib: "ggsvelte", value: 15.8, kind: "ggsvelte", label: "15.8 ms" },
        { lib: "SveltePlot", value: 647.6, kind: "peer", label: "647.6 ms" },
        { lib: "Unovis", value: 173.7, kind: "peer", label: "173.7 ms" },
      ],
      title: "order test",
      subtitle: "Cold-mount milliseconds · lower is better",
      ariaLabel: "order test",
    });
    const x = bandX(spec);
    expect(x.domain).toEqual(["ggsvelte", "TanStack", "LayerCake", "Unovis", "SveltePlot"]);
    expect(x.reverse).toBe(true);
  });

  it("breaks equal values by library name so the domain stays stable", () => {
    const spec = benchmarkChartSpec({
      id: "tie-test",
      bars: [
        { lib: "Zebra", value: 10, kind: "peer", label: "10 ms" },
        { lib: "Alpha", value: 10, kind: "peer", label: "10 ms" },
      ],
      title: "tie",
      subtitle: "s",
      ariaLabel: "a",
    });
    expect(bandX(spec).domain).toEqual(["Alpha", "Zebra"]);
  });

  it("renders those domain values from fastest at the top after coord flip", () => {
    const bars = [
      { lib: "LayerCake", value: 54.7, kind: "peer" as const, label: "54.7 ms" },
      { lib: "TanStack", value: 51.2, kind: "peer" as const, label: "51.2 ms" },
      { lib: "ggsvelte", value: 15.8, kind: "ggsvelte" as const, label: "15.8 ms" },
      { lib: "SveltePlot", value: 647.6, kind: "peer" as const, label: "647.6 ms" },
      { lib: "Unovis", value: 173.7, kind: "peer" as const, label: "173.7 ms" },
    ];
    const svg = benchmarkChartSvg(
      {
        id: "order-render",
        bars,
        title: "order test",
        subtitle: "Cold-mount milliseconds · lower is better",
        ariaLabel: "order test",
      },
      { width: 560, height: 335, mode: "light" },
    );
    expect(tickTitlesTopToBottom(svg)).toEqual([
      "ggsvelte",
      "TanStack",
      "LayerCake",
      "Unovis",
      "SveltePlot",
    ]);
  });
});

describe("committed bench SVGs", () => {
  it("draw every card's ticks in increasing mount time, top to bottom", () => {
    for (const card of BENCHMARK_CHART_CARDS) {
      const filename = card.path.replace("/benchmarks/", "");
      const svg = readFileSync(join(STATIC_BENCHMARKS, filename), "utf8");
      const titles = tickTitlesTopToBottom(svg);
      expect(titles.length, card.id).toBeGreaterThan(1);
      const values = [...svg.matchAll(/y="([0-9.]+)"[^>]*>(([0-9][0-9.,]*) ms)</g)]
        .map((match) => ({ y: Number(match[1]), value: Number(match[3]!.replaceAll(",", "")) }))
        .toSorted((a, b) => a.y - b.y)
        .map((row) => row.value);
      expect(values.length, card.id).toBe(titles.length);
      expect(values, card.id).toEqual([...values].toSorted((a, b) => a - b));
    }
  });

  it("renders the README grid as four panels with the same four libraries in each", () => {
    const svg = readFileSync(join(STATIC_BENCHMARKS, GRID_FILE), "utf8");
    const strips = [
      ...svg.matchAll(/class="gg-strip" transform="translate\(([\d.]+),([\d.]+)\)"/g),
    ];
    const [topLeft, topRight, bottomLeft, bottomRight] = strips;
    expect(strips).toHaveLength(4);
    expect(topLeft?.[1]).toBe(bottomLeft?.[1]);
    expect(topRight?.[1]).toBe(bottomRight?.[1]);
    expect(topLeft?.[2]).toBe(topRight?.[2]);
    expect(bottomLeft?.[2]).toBe(bottomRight?.[2]);
    expect(Number(topLeft?.[1])).toBeLessThan(Number(topRight?.[1]));
    expect(Number(topLeft?.[2])).toBeLessThan(Number(bottomLeft?.[2]));
    const axes = svg.split('class="gg-axis gg-axis-y"').slice(1);
    expect(axes).toHaveLength(4);
    for (const axis of axes) {
      expect(tickTitlesTopToBottom(axis)).toEqual(["ggts", "LayerCake", "TanStack", "Unovis"]);
    }
    expect([...svg.matchAll(/>[\d,.]+ ms<\/text>/g)]).toHaveLength(16);
    expect(svg).toContain(">Median time including paint · Lower is better</text>");
  });

  it("sizes single-card SVGs for wide 1.0x rendering with compact bars and clean subtitles", () => {
    for (const card of BENCHMARK_CHART_CARDS) {
      expect(card.width, card.id).toBeGreaterThanOrEqual(560);
      expect(card.height, card.id).toBeLessThanOrEqual(230);
      expect(card.width / card.height, card.id).toBeGreaterThanOrEqual(2.4);

      const svg = file(card.path.replace("/benchmarks/", ""));
      const [width, height] = numbers(svg, / width="([\d.]+)" height="([\d.]+)"/);
      expect([width, height], card.id).toEqual([card.width, card.height]);

      const [titleX] = numbers(svg, /class="gg-title" x="([\d.]+)"/);
      const [panelX] = numbers(
        svg,
        /class="gg-panel" data-panel="0" transform="translate\(([\d.]+),/,
      );
      expect(titleX!, card.id).toBeLessThan(panelX! - 20);

      const subtitle = /class="gg-subtitle"[^>]*>([^<]+)</.exec(svg)?.[1] ?? "";
      expect(subtitle, card.id).toContain("ms");
      expect(subtitle, card.id).not.toContain("·");
      expect(subtitle, card.id).not.toContain(";");
      expect(card.alt, card.id).not.toContain("·");
      expect(card.alt, card.id).not.toContain(";");

      const bars = readPanels(svg)[0]!.bars.toSorted((a, b) => a.top - b.top);
      expect(bars, card.id).toHaveLength(4);
      const barHeight = bars[0]!.height;
      const gap = bars[1]!.top - (bars[0]!.top + barHeight);
      expect(barHeight, card.id).toBeGreaterThanOrEqual(17);
      expect(barHeight, card.id).toBeLessThanOrEqual(23);
      expect(gap, card.id).toBeLessThanOrEqual(11);
      expect(gap, card.id).toBeLessThan(barHeight * 0.6);
    }
  });

  it("retains the LayerCake 11 double-draw mount disclosure in methodology docs", () => {
    const methodology = readFileSync(
      join(import.meta.dir, "..", "benchmarks", "competitive", "README.md"),
      "utf8",
    );
    expect(methodology).toContain("LayerCake draws twice on mount.");
    expect(methodology).toContain("LayerCake 11 measures its container in the browser.");
  });
});

/** Attribute values of the first element that `pattern` finds. */
function numbers(source: string, pattern: RegExp): number[] {
  const match = pattern.exec(source);
  if (match === null) throw new Error(`no match for ${pattern}`);
  return match.slice(1).map(Number);
}

/** Each panel's width, bars, and value labels, from top to bottom. */
function readPanels(svg: string) {
  return svg
    .split('<g class="gg-panel"')
    .slice(1)
    .map((panel) => {
      const [width] = numbers(panel, /class="gg-panel-background" width="([\d.]+)"/);
      const marks = panel.slice(panel.indexOf('class="gg-batch gg-rects"'));
      const bars = [
        ...marks.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g),
      ].map((match) => ({
        top: Number(match[2]),
        height: Number(match[4]),
        end: Number(match[1]) + Number(match[3]),
        middle: Number(match[2]) + Number(match[4]) / 2,
      }));
      const labels = [...marks.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([\d.,]+ ms)</g)].map(
        (match) => ({ start: Number(match[1]), middle: Number(match[2]), text: match[3]! }),
      );
      return { width: width!, bars, labels };
    });
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].toSorted((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

function file(name: string): string {
  return readFileSync(join(STATIC_BENCHMARKS, name), "utf8");
}

describe("published chart cards", () => {
  const pairs = [
    ...BENCHMARK_CHART_CARDS.map((card) => [card.path, card.darkPath]),
    [GRID_FILE, GRID_DARK_FILE],
  ].map(([light, dark]) => [light!, dark!].map((path) => path.replace("/benchmarks/", "")));

  it.each(pairs)("%s and %s are framed cards with readable text", (...names) => {
    for (const name of names) {
      const svg = file(name);
      const [left, top, width, height] = numbers(
        svg,
        /viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/,
      );
      const card =
        /<rect class="bench-frame" x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)" rx="[1-9]\d*" fill="(#\w{6})" stroke="(#\w{6})" vector-effect="non-scaling-stroke"/.exec(
          svg,
        );
      expect(card, `${name} frame with non-scaling-stroke`).not.toBeNull();
      expect(card!.slice(1, 5).map(Number), name).toEqual([
        left! + 0.5,
        top! + 0.5,
        width! - 1,
        height! - 1,
      ]);
      const paper = card![5]!;
      expect(card![6], name).not.toBe(paper);
      const textColors = [...svg.matchAll(/<text [^>]*fill="var\(--[\w-]+, (#\w{6})\)"/g)].map(
        (match) => match[1]!,
      );
      expect(textColors.length, name).toBeGreaterThan(0);
      for (const color of textColors) expect(contrast(color, paper), name).toBeGreaterThan(4.5);
    }
  });

  it.each(pairs)("%s and %s draw the same chart in different colors", (light, dark) => {
    const shape = (name: string) => file(name).replaceAll(/#[\da-f]{6}/g, "color");
    expect(shape(light)).toBe(shape(dark));
    expect(file(light)).not.toBe(file(dark));
  });

  it.each(pairs.map(([light]) => light!))(
    "%s lines up bars and labels without tick marks",
    (name) => {
      const svg = file(name);
      expect(svg.match(/class="gg-tick"/g)?.length, name).toBeGreaterThanOrEqual(4);
      expect(svg).not.toMatch(/class="gg-tick"[^>]*>(?:<title>[^<]*<\/title>)?<line/);
      const panels = readPanels(svg);
      const ends = panels.map(({ width, bars, labels }) => {
        expect(labels).toHaveLength(4);
        expect(bars).toHaveLength(4);
        for (const [index, bar] of bars.entries()) {
          const label = labels[index]!;
          expect(label.start - bar.end).toBeCloseTo(7, 1);
          expect(Math.abs(label.middle - bar.middle)).toBeLessThanOrEqual(0.5);
        }
        // The bars are in the order of their values. The panels of the grid share one order of rows.
        const rows = bars.map((bar) => bar.middle).toSorted((x, y) => x - y);
        const steps = rows.slice(1).map((middle, index) => middle - rows[index]!);
        for (const step of steps) expect(step).toBeCloseTo(steps[0]!, 1);
        return (
          width -
          Math.max(...labels.map((label) => label.start + measurer.measureWidth(label.text, 13)))
        );
      });
      // The longest label stops 8px before the panel edge: no clipping, no wide blank margin.
      expect(Math.min(...ends)).toBeCloseTo(8, 0);
      for (const end of ends) expect(end).toBeLessThan(20);
    },
  );
});

describe("benchmarkChartSrc", () => {
  it("appends the SVG sha so a regen busts the docs-site cache", () => {
    expect(
      benchmarkChartSrc(
        "/benchmarks/bench-scatter-1k-mount.svg",
        "fd2cb838c7c94b785796e5521f4920fb7ac75ecebced390e87789db548ee9df1",
      ),
    ).toBe(
      "/benchmarks/bench-scatter-1k-mount.svg?v=fd2cb838c7c94b785796e5521f4920fb7ac75ecebced390e87789db548ee9df1",
    );
  });
});

describe("homepage highlights", () => {
  it("publishes the same four-library SVG cohort in each tab", () => {
    expect(BENCHMARK_CHART_CARDS.map((card) => card.id)).toEqual([
      "core-scatter-10k-mount",
      "core-scatter-1k-mount",
      "core-scatter-10k-update",
      "core-line-30k-update",
    ]);
    for (const card of buildCards(readSnapshot().renderer!)) {
      expect(card.chart.bars.map((bar) => bar.lib).toSorted(), card.id).toEqual([
        "LayerCake",
        "TanStack",
        "Unovis",
        "ggts",
      ]);
    }
  });
});

describe("benchmark claim integrity", () => {
  const libs = [
    "ggsvelte-svg",
    "ggsvelte-react",
    "ggsvelte-ggplot",
    "d3",
    "uplot",
    "chartjs",
    "echarts",
    "tanstack-react",
    "tanstack-svelte",
    "svelteplot",
    "layercake",
    "unovis",
  ];
  const browser: BrowserResults = {
    libs: [],
    generatedAt: "2026-09-08T00:00:00Z",
    provenance: { commit: "test", dirty: false, mode: "production", versions: {} },
    results: libs.flatMap((lib) =>
      CASES.filter((entry) => entry.defaultBrowser).map(({ id: caseId }) => ({
        lib,
        caseId,
        ok: true,
        mountMedianMs: lib.startsWith("ggsvelte") ? 100 : 10,
        updateMedianMs: lib.startsWith("ggsvelte") ? 80 : 5,
      })),
    ),
  };
  it("does not falsify or reorder measurements when a selected workload regresses", () => {
    const cards = buildCards(browser);
    expect(cards).toHaveLength(4);
    for (const card of cards) expect(card.chart.bars.at(-1)?.kind).toBe("ggsvelte");
  });
  it("updates only the benchmark chart block in README without requiring a bundle-size row", async () => {
    const source =
      "# Intro\n\n<!-- framework-benchmark-charts:start -->\nold charts\n<!-- framework-benchmark-charts:end -->\n\n## Why ggts?\n";
    const rendered = await readmeSource(
      source,
      benchmarkGridLabel(buildCards(browser)),
      join(import.meta.dir, "../README.md"),
    );
    expect(rendered).toContain("# Intro");
    expect(rendered).toContain("## Why ggts?");
    expect(rendered.match(/<img /g)).toHaveLength(1);
    expect(rendered).toMatch(
      new RegExp(`<img[^>]*alt="[^"]*30,000-point line · Data update[^"]*"[^>]*${GRID_FILE}`),
    );
    expect(rendered).toMatch(
      new RegExp(`<source[^>]*prefers-color-scheme: dark[^>]*${GRID_DARK_FILE}`),
    );
    expect(rendered).not.toContain("SveltePlot");
    expect(rendered).not.toContain("bench-react");
    expect(rendered).not.toContain("bench-svelte");
  });

  it("keeps the SVG cohort fixed and uses its own run without mixing framework timings", () => {
    const renderer = {
      ...browser,
      results: browser.results.map((cell) => ({ ...cell, mountMedianMs: 7, updateMedianMs: 3 })),
    };
    const cards = buildCards(renderer);
    const core = cards.find((card) => card.id === "core-scatter-10k-mount")!;
    expect(core.chart.bars.map((bar) => bar.lib).toSorted()).toEqual(
      ["ggts", "LayerCake", "Unovis", "TanStack"].toSorted(),
    );
    expect(core.chart.bars.every((bar) => bar.value === 7)).toBe(true);
    expect(cards.every((card) => card.id.startsWith("core-"))).toBe(true);
  });

  it("binds published measurements to one clean commit while retaining historical provenance", () => {
    const snapshot: PublishedSnapshot = {
      browser: {
        ...browser,
        libs: LIBS,
        results: LIBS.filter((lib) => lib.browser).flatMap((lib) =>
          CASES.filter((c) => c.defaultBrowser && libSupports(lib, c.scenario)).map((c) => ({
            lib: lib.id,
            caseId: c.id,
            ok: true,
            mountMedianMs: 1,
            updateMedianMs: 1,
          })),
        ),
      },
      bundles: {
        generatedAt: browser.generatedAt,
        provenance: browser.provenance,
        results: LIBS.filter((lib) => lib.bundle).flatMap((lib) =>
          lib.scenarios.map((scenario) => ({ lib: lib.id, scenario, ok: true, gzipKB: 1 })),
        ),
      },
      ssr: {
        generatedAt: browser.generatedAt,
        provenance: browser.provenance,
        method: "test",
        results: [],
      },
      highN: { generatedAt: "2026-08-10T00:00:00Z", host: {}, protocol: {}, results: [] },
    };
    expect(validateSnapshot(snapshot)).toBe(snapshot);
    const renderer = {
      ...snapshot.browser,
      provenance: { ...browser.provenance, commit: "new-svg-run" },
    };
    expect(validateSnapshot({ ...snapshot, renderer }).renderer).toBe(renderer);
    expect(() => validateSnapshot({ ...snapshot, renderer: { ...renderer, results: [] } })).toThrow(
      /missing valid/,
    );
    expect(() =>
      validateSnapshot({
        ...snapshot,
        renderer: { ...renderer, provenance: { ...renderer.provenance, dirty: true } },
      }),
    ).toThrow(/clean source commit/);
    expect(() =>
      validateSnapshot({
        ...snapshot,
        renderer: {
          ...renderer,
          libs: renderer.libs.map((lib) => ({ ...lib, form: "canvas" as const })),
        },
      }),
    ).toThrow(/SVG adapter/);
    for (const lib of ["ggsvelte-ggplot-lean", "ggsvelte-react-static"]) {
      const results = snapshot.bundles.results.filter((cell) => cell.lib !== lib);
      expect(() =>
        validateSnapshot({ ...snapshot, bundles: { ...snapshot.bundles, results } }),
      ).toThrow(`Published bundle matrix is incomplete: ${lib}/scatter-color`);
    }
    expect(() =>
      validateSnapshot({
        ...snapshot,
        ssr: { ...snapshot.ssr, provenance: { ...browser.provenance, dirty: true } },
      }),
    ).toThrow(/same clean source commit/);
    expect(() =>
      validateSnapshot({
        ...snapshot,
        bundles: { ...snapshot.bundles, provenance: { ...browser.provenance, commit: "other" } },
      }),
    ).toThrow(/same clean source commit/);
  });

  it("rejects missing or invalid measurements instead of hiding their bars", () => {
    expect(() => buildCards({ ...browser, results: browser.results.slice(1) })).toThrow(
      /missing valid/,
    );
    expect(() =>
      buildCards({
        ...browser,
        results: browser.results.map((r) => ({ ...r, updateMedianMs: NaN })),
      }),
    ).toThrow(/missing valid/);
  });
});
