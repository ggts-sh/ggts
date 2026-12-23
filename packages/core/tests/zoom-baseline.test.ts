import { describe, expect, it } from "bun:test";
import type { PortableSpec } from "@ggts-sh/spec";

import { runPipeline, trainZoomBaseline } from "../src/index.js";
import type { RunOptions, ScaleState } from "../src/index.js";

type Row = { x: number; y: number; g: string };
const SIZE = { width: 480, height: 320 };
const row = (x: number, g: string): Row => ({ x, y: x * 2, g });
const plot = (values: Row[], domain?: [number, number]): PortableSpec => ({
  edition: 2026,
  data: { values },
  layers: [{ geom: "point", aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "g" } } }],
  ...(domain !== undefined && { scales: { x: { type: "linear", domain } } }),
});
const rows = [row(1, "a"), row(2, "b"), row(3, "c"), row(4, "d")];

/** The result that each zoom step must have: the unzoomed chart runs again before the zoomed one. */
function runBoth(
  values: Row[],
  domain: [number, number],
  committed: Record<string, ScaleState> | undefined,
) {
  const options: RunOptions = {
    ...SIZE,
    ...(committed !== undefined && { prevScales: committed }),
  };
  const unzoomed = runPipeline(plot(values), options);
  return runPipeline(plot(values, domain), {
    ...options,
    prevScales: unzoomed.scales.state,
    baselineDomains: unzoomed.domains.effective,
  });
}

describe("trainZoomBaseline", () => {
  it("gives each zoom step the result of a new unzoomed run", () => {
    // "z" is a color of an earlier data set. It must keep its place in the palette.
    const first = runPipeline(plot([row(1, "z"), row(2, "b")]), SIZE).scales.state;
    for (const start of [undefined, first]) {
      const baseline = trainZoomBaseline(plot(rows), {
        ...SIZE,
        ...(start !== undefined && { prevScales: start }),
      });
      let expected = start;
      let actual = start;
      // The last two steps show no row and then all rows.
      for (const domain of [
        [3.5, 5],
        [1.5, 3.5],
        [10, 20],
        [0, 5],
      ] as [number, number][]) {
        const want = runBoth(rows, domain, expected);
        const got = runPipeline(plot(rows, domain), { ...SIZE, ...baseline(actual) });
        expect(got.scales.state).toEqual(want.scales.state);
        expect(got.domains).toEqual(want.domains);
        expect(got.scene).toEqual(want.scene);
        expected = want.scales.state;
        actual = got.scales.state;
      }
    }
  });
});
