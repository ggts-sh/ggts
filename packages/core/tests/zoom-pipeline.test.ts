import { describe, expect, it } from "bun:test";
import type { PortableSpec } from "@ggts-sh/spec";

import { preparePipeline, prepareZoomPipeline, trainZoomBaseline } from "../src/index.js";
import type { RenderModel, RuntimeRowFilterClause, ScaleState } from "../src/index.js";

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
    const baseline = zoomed === null ? undefined : trainZoomBaseline(unzoomed, options)(fresh);
    const want = preparePipeline(zoomed ?? unzoomed, { ...options, ...baseline })(SIZE);
    expect(shown(got)).toEqual(shown(want));
    kept = got.scales.state;
    fresh = want.scales.state;
    return reads;
  });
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
    const first = run(null, undefined)(SIZE);
    const zoomed = run(spec([0, 4]), first.scales.state)(SIZE);
    expect(colors(zoomed)).toBeGreaterThan(colors(first));
    expect(run(null, zoomed.scales.state)(SIZE).scales.state).toEqual(zoomed.scales.state);
  });

  it("gives a warning about the palette one time", () => {
    const many = chart(24, 12);
    const other = chart(24, 12, "set2");
    const zoom: [number, number] = [0, 10];
    compare([
      { data: many },
      { data: many, domain: zoom },
      { data: many },
      { data: other },
      { data: other, domain: zoom },
      { data: other },
    ]);
  });
});
