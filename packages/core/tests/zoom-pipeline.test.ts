import { describe, expect, it } from "bun:test";
import type { PortableSpec, SpecInput } from "@ggts-sh/spec";

import * as core from "../src/index.js";
import * as coreHeadless from "../src/headless-entry.js";
import * as coreRender from "../src/render-entry.js";
import { EDITION_DEFAULTS } from "../src/editions.js";
import { preparePipeline, prepareZoomPipeline, runPipeline } from "../src/index.js";
import type {
  RenderModel,
  RuntimeRowFilterClause,
  ScaleState,
  TextMeasurer,
} from "../src/index.js";
import { fromAny } from "@total-typescript/shoehorn";

const SIZE = { width: 480, height: 320 };

/** `reads` counts the cells of the y column that a run reads. */
function chart(size: number, groups: number, scheme = "tableau10") {
  const work = { reads: 0 };
  const values = Array.from({ length: size }, (_, x) => ({
    x,
    get y() {
      work.reads++;
      return x;
    },
    g: `g${x % groups}`,
  }));
  const plot = (domain?: [number, number]): PortableSpec => ({
    edition: 2026,
    data: { values },
    layers: [
      { geom: "point", aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "g" } } },
    ],
    scales: { color: { scheme }, ...(domain !== undefined && { x: { type: "linear", domain } }) },
  });
  const unzoomed = plot();
  return { work, unzoomed, zoomed: plot };
}

type Step = {
  data: ReturnType<typeof chart>;
  domain?: [number, number];
  rowFilters?: readonly RuntimeRowFilterClause[];
};

/** The visible result of a model, without the ID of its run. */
const shown = ({ scene, domains, scales, warnings, advisories }: RenderModel) => ({
  scene: { ...scene, runId: 0 },
  domains,
  state: scales.state,
  warnings,
  advisories,
});

/** Runs the steps with the kept unzoomed run of each data set, and with new runs only. */
function compare(steps: readonly Step[]) {
  const runs = new Map<Step["data"], ReturnType<typeof prepareZoomPipeline>>();
  let kept: Record<string, ScaleState> | undefined;
  let fresh: Record<string, ScaleState> | undefined;
  return steps.map(({ data, domain, rowFilters }) => {
    const { unzoomed, work } = data;
    const zoomed = domain === undefined ? null : data.zoomed(domain);
    const filters = rowFilters !== undefined && { rowFilters };
    work.reads = 0;
    const run =
      runs.get(data) ??
      prepareZoomPipeline(unzoomed, { ...filters, ...(kept && { prevScales: kept }) });
    runs.set(data, run);
    const got = run(zoomed, kept)(SIZE);
    const { reads } = work;
    const options = { ...filters, ...(fresh && { prevScales: fresh }) };
    const baselineModel = zoomed === null ? undefined : preparePipeline(unzoomed, options)(SIZE);
    const want = preparePipeline(
      zoomed ?? unzoomed,
      baselineModel === undefined
        ? options
        : {
            ...options,
            prevScales: baselineModel.scales.state,
            baselineDomains: baselineModel.domains.effective,
          },
    )(SIZE);
    expect(shown(got)).toEqual(shown(want));
    kept = got.scales.state;
    fresh = want.scales.state;
    return reads;
  });
}

function reorderState(state: ScaleState): ScaleState {
  return {
    exhaustWarned: state.exhaustWarned,
    nextIndex: state.nextIndex,
    assignments: state.assignments.map(([k, i]) => [k, i] as [string, number]),
    fingerprint: state.fingerprint,
    version: state.version,
  };
}

function reorderStateMap(states: Record<string, ScaleState>): Record<string, ScaleState> {
  const out: Record<string, ScaleState> = {};
  for (const key of Object.keys(states).toReversed()) {
    out[key] = reorderState(states[key]!);
  }
  return out;
}

describe("prepareZoomPipeline", () => {
  it("reads the rows of the unzoomed chart one time for its zooms and the zoom reset", () => {
    const data = chart(20, 3);
    // A zoomed run reads the column one time, and the zoom reset not at all.
    expect(
      compare([{ data }, { data, domain: [0, 10] }, { data, domain: [5, 15] }, { data }, { data }]),
    ).toEqual([20, 20, 20, 0, 0]);
  });

  it("gives the result of new runs with a filter, new colors, and another chart before", () => {
    const small = chart(20, 3);
    const large = chart(40, 4);
    const rowFilters = [{ field: "g", values: ["g0"], mode: "exclude" }] as const;
    const reads = compare([
      { data: small, domain: [0, 10] },
      { data: large, domain: [0, 10], rowFilters },
      { data: large, rowFilters },
      { data: small },
    ]);
    // The scale state now holds a color of the other chart, so this chart runs again.
    expect(reads.slice(2)).toEqual([0, 20]);
  });

  it("keeps a color that only a zoom step shows", () => {
    const spec = (domain?: [number, number]): PortableSpec => ({
      edition: 2026,
      data: { values: Array.from({ length: 20 }, (_, x) => ({ x })) },
      layers: [
        {
          geom: "bar",
          stat: "bin",
          params: { bins: 4 },
          aes: { x: { field: "x" }, y: { stat: "count" }, fill: { stat: "count" } },
        },
      ],
      scales: {
        fill: { type: "ordinal" },
        ...(domain !== undefined && { x: { type: "linear", domain } }),
      },
    });
    const colors = (model: RenderModel) => model.scales.state["fill"]!.assignments.length;
    const run = prepareZoomPipeline(spec(), {});
    const first = run(null)(SIZE);
    const zoomed = run(spec([0, 4]), first.scales.state)(SIZE);
    expect(colors(zoomed)).toBeGreaterThan(colors(first));
    expect(run(null, zoomed.scales.state)(SIZE).scales.state).toEqual(zoomed.scales.state);
  });

  it("gives a warning about the palette one time and caches reset #2+", () => {
    const many = chart(24, 12);
    const other = chart(24, 12, "set2");
    const zoom: [number, number] = [0, 10];
    const reads = compare([
      { data: many },
      { data: many, domain: zoom },
      { data: many },
      { data: many },
      { data: many },
      { data: other },
      { data: other, domain: zoom },
      { data: other },
      { data: other },
    ]);
    // Reset #1 after a latched warning re-prepares cleanly; resets #2+ reuse the cached clean run.
    expect(reads).toEqual([24, 24, 24, 0, 0, 24, 24, 24, 0]);
  });

  it("matches unzoomed-then-zoomed runs across empty and full zoom ranges with prior state", () => {
    type Row = { x: number; y: number; g: string };
    const row = (x: number, g: string): Row => ({ x, y: x * 2, g });
    const plot = (values: Row[], domain?: [number, number]): PortableSpec => ({
      edition: 2026,
      data: { values },
      layers: [
        { geom: "point", aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "g" } } },
      ],
      ...(domain !== undefined && { scales: { x: { type: "linear", domain } } }),
    });
    const rows = [row(1, "a"), row(2, "b"), row(3, "c"), row(4, "d")];
    const first = runPipeline(plot([row(1, "z"), row(2, "b")]), SIZE).scales.state;
    for (const start of [undefined, first]) {
      const startOpts = start === undefined ? {} : { prevScales: start };
      const run = prepareZoomPipeline(plot(rows), startOpts);
      let expected = start;
      let actual = start;
      for (const domain of [
        [3.5, 5],
        [1.5, 3.5],
        [10, 20],
        [0, 5],
      ] as [number, number][]) {
        const opts = expected === undefined ? {} : { prevScales: expected };
        const unzoomed = runPipeline(plot(rows), { ...SIZE, ...opts });
        const want = runPipeline(plot(rows, domain), {
          ...SIZE,
          ...opts,
          prevScales: unzoomed.scales.state,
          baselineDomains: unzoomed.domains.effective,
        });
        const got = run(plot(rows, domain), actual)(SIZE);
        expect(shown(got)).toEqual(shown(want));
        expected = want.scales.state;
        actual = got.scales.state;
      }
    }
  });

  it("reuses unzoomed runs when ScaleState map and entry keys are reordered", () => {
    const work = { reads: 0 };
    const values = Array.from({ length: 12 }, (_, x) => ({
      x,
      get y() {
        work.reads++;
        return x;
      },
      c: `c${x % 3}`,
      f: `f${x % 2}`,
    }));
    const spec: PortableSpec = {
      edition: 2026,
      data: { values },
      layers: [
        {
          geom: "point",
          aes: {
            x: { field: "x" },
            y: { field: "y" },
            color: { field: "c" },
            fill: { field: "f" },
          },
        },
      ],
    };
    const run = prepareZoomPipeline(spec, {});
    const initial = run(null)(SIZE);
    const reordered = reorderStateMap(initial.scales.state);
    work.reads = 0;
    const reset = run(null, reordered)(SIZE);
    expect(work.reads).toBe(0);
    expect(shown(reset)).toEqual(shown(initial));
  });

  it("reuses pinned-mode and data-mode palette-exhausted runs without false re-prepares", () => {
    const palette = Array.from({ length: 10 }, (_, i) => `#${String(i).repeat(6)}`);
    for (const mode of ["pinned", "data", "viridis"] as const) {
      const data = chart(24, 12);
      const spec: PortableSpec = {
        ...data.unzoomed,
        scales: {
          color:
            mode === "pinned"
              ? {
                  type: "ordinal",
                  domain: Array.from({ length: 12 }, (_, i) => `g${i}`),
                  range: palette,
                  onExhaust: "cycle",
                }
              : mode === "data"
                ? { type: "ordinal", domainMode: "data", range: palette, onExhaust: "cycle" }
                : { type: "ordinal", scheme: "viridis" },
        },
      };
      data.work.reads = 0;
      const run = prepareZoomPipeline(spec, {});
      expect(data.work.reads).toBe(24);
      const first = run(null)(SIZE);
      expect(first.warnings.some((w) => w.code === "palette-exhausted")).toBe(mode !== "viridis");

      data.work.reads = 0;
      const reset1 = run(null, reorderStateMap(first.scales.state))(SIZE);
      const reset2 = run(null, first.scales.state)(SIZE);
      expect(data.work.reads).toBe(0);
      expect(shown(reset1)).toEqual(shown(first));
      expect(shown(reset2)).toEqual(shown(first));
    }
  });

  it("preserves initial warning run for original prevScales and caches clean runs after mismatch warnings", () => {
    const many = chart(24, 12);
    const run = prepareZoomPipeline(many.unzoomed, {});
    const initial = run(null)(SIZE);
    expect(initial.warnings.map((w) => w.code)).toContain("palette-exhausted");

    many.work.reads = 0;
    const reset1 = run(null, initial.scales.state)(SIZE);
    expect(many.work.reads).toBe(24);
    expect(reset1.warnings.map((w) => w.code)).not.toContain("palette-exhausted");

    many.work.reads = 0;
    const reset2 = run(null, reorderStateMap(initial.scales.state))(SIZE);
    expect(many.work.reads).toBe(0);
    expect(reset2.warnings.map((w) => w.code)).not.toContain("palette-exhausted");

    // Original prevScales (omitted / undefined) still returns the initial warning run.
    many.work.reads = 0;
    expect(run(null)(SIZE).warnings.map((w) => w.code)).toContain("palette-exhausted");
    expect(many.work.reads).toBe(0);

    // Version mismatch on a discrete style scale also re-prepares once and caches reset #2+.
    const styleData = chart(10, 3);
    const styleSpec: PortableSpec = {
      edition: 2026,
      data: styleData.unzoomed.data,
      layers: [
        {
          geom: "point",
          aes: { x: { field: "x" }, y: { field: "y" }, shape: { field: "g" } },
        },
      ],
      scales: { shape: { type: "ordinal" } },
    };
    const baseShape = runPipeline(styleSpec, SIZE).scales.state["shape"]!;
    const badVersion = { shape: fromAny<ScaleState>({ ...baseShape, version: 99 }) };
    const styleRun = prepareZoomPipeline(styleSpec, { prevScales: badVersion });
    const styleInit = styleRun(null, badVersion)(SIZE);
    expect(styleInit.warnings.map((w) => w.code)).toContain("style-version-mismatch");

    styleData.work.reads = 0;
    const styleReset1 = styleRun(null, styleInit.scales.state)(SIZE);
    expect(styleData.work.reads).toBe(10);
    expect(styleReset1.warnings.map((w) => w.code)).not.toContain("style-version-mismatch");

    styleData.work.reads = 0;
    const styleReset2 = styleRun(null, styleInit.scales.state)(SIZE);
    expect(styleData.work.reads).toBe(0);
    expect(styleReset2.warnings.map((w) => w.code)).not.toContain("style-version-mismatch");
  });

  it("widens prepareZoomPipeline inputs and PlotAtSize layout overrides, and keeps exports on root only", () => {
    const rows = Array.from({ length: 12 }, (_, x) => ({ x, y: x * 2, g: `g${x % 2}` }));
    const specInput: SpecInput = {
      data: { name: "pts" },
      datasets: { pts: [{ x: 0, y: 0, g: "shadowed" }] },
      layers: [{ geom: "point", aes: { x: "x", y: "y", color: "g" } }],
    };
    const calls: string[] = [];
    const customMeasurer: TextMeasurer = {
      measureWidth(text, size) {
        calls.push(text);
        return text.length * size;
      },
      measureHeight(size) {
        return size * 1.2;
      },
    };
    const run = prepareZoomPipeline(specInput, {
      data: { pts: rows },
      allowOverride: true,
      editions: EDITION_DEFAULTS,
      canvasThreshold: 5,
    });
    const atSize = run(null);
    const canvasModel = atSize(SIZE);
    expect(canvasModel.layerBackends).toEqual(["canvas"]);
    expect(canvasModel.row(0)?.["g"]).toBe("g0");

    const svgModel = atSize({ ...SIZE, canvasThreshold: 100, measureText: customMeasurer });
    expect(svgModel.layerBackends).toEqual(["svg"]);
    expect(calls.length).toBeGreaterThan(0);

    // Subsequent call without overrides keeps the prepared canvasThreshold and measurer.
    calls.length = 0;
    expect(atSize(SIZE).layerBackends).toEqual(["canvas"]);
    expect(calls).toEqual([]);

    const zoomedInput: SpecInput = {
      ...specInput,
      scales: { x: { type: "linear", domain: [0, 6], expand: { mult: 0, add: 0 } } },
    };
    const zoomedModel = run(zoomedInput, canvasModel.scales.state)(SIZE);
    expect(zoomedModel.domains.effective.x).toEqual([0, 6]);
    expect(zoomedModel.domains.baseline.x).toEqual(canvasModel.domains.effective.x);

    // @ts-expect-error baselineDomains is owned by prepareZoomPipeline, not caller options
    prepareZoomPipeline(specInput, { baselineDomains: canvasModel.domains.effective });
    // @ts-expect-error baselineScales is owned by prepareZoomPipeline, not caller options
    prepareZoomPipeline(specInput, { baselineScales: {} });

    expect("trainZoomBaseline" in core).toBe(false);
    expect("preparePipeline" in core).toBe(true);
    expect("prepareZoomPipeline" in core).toBe(true);
    expect("preparePipeline" in coreRender).toBe(false);
    expect("prepareZoomPipeline" in coreRender).toBe(false);
    expect("preparePipeline" in coreHeadless).toBe(false);
    expect("prepareZoomPipeline" in coreHeadless).toBe(false);
  });
});
