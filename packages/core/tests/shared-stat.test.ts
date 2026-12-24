import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { aes, gg } from "@ggts-sh/spec";

import { clearSharedStats, sharedStat } from "../src/pipeline/shared-stat.js";
import { runPipeline } from "../src/index.js";

interface Input {
  x: Float64Array;
  groups: readonly number[];
  carried: Record<string, readonly (string | null)[]>;
  params?: { n?: number; linewidth?: number };
}

describe("sharedStat", () => {
  let runs = 0;
  const stat = ({ params }: Input) => ({ run: ++runs, n: params?.n });
  const input = (change: Partial<Input> = {}): Input => ({
    x: Float64Array.of(1, Number.NaN, 3),
    groups: [0, 0, 1],
    carried: { size: ["a", null, "b"] },
    params: { n: 5 },
    ...change,
  });
  beforeEach(() => {
    runs = 0;
  });
  afterEach(clearSharedStats);

  it("gives equal inputs one result, also with another line width", () => {
    const first = sharedStat(stat, input());
    expect(sharedStat(stat, input())).toBe(first);
    expect(sharedStat(stat, input({ params: { n: 5, linewidth: 4 } }))).toBe(first);
    expect(runs).toBe(1);
  });

  it.each<[string, Partial<Input>]>([
    ["a value", { x: Float64Array.of(1, Number.NaN, 4) }],
    ["the number of rows", { x: Float64Array.of(1, Number.NaN) }],
    ["a group", { groups: [0, 1, 1] }],
    ["a carried field with the name of a paint value", { carried: { size: ["a", null, "c"] } }],
    ["the carried fields", { carried: {} }],
    ["a parameter", { params: { n: 6 } }],
    ["a missing parameter", { params: {} }],
  ])("computes again for another input: %s", (_, change) => {
    sharedStat(stat, input());
    sharedStat(stat, input(change));
    expect(runs).toBe(2);
  });

  it("keeps the results of two statistics apart", () => {
    sharedStat(stat, input());
    expect(sharedStat(() => "other", input())).toBe("other");
  });
});

describe("layers that need the same statistic", () => {
  const rows = Array.from({ length: 300 }, (_, i) => ({ x: (i * 37) % 101, g: `g${i % 3}` }));
  const chart = (layers: number) => {
    let plot = gg(rows, aes({ x: "x", color: "g" }));
    for (let i = 0; i < layers; i++) plot = plot.geomDensity({ alpha: 1 / (i + 1) });
    return plot.spec();
  };
  const sorts = (layers: number) => {
    const sort = spyOn(Float64Array.prototype, "toSorted");
    try {
      runPipeline(chart(layers), { width: 400, height: 300 });
      return sort.mock.calls.length;
    } finally {
      sort.mockRestore();
    }
  };

  it("compute it one time in a run, and again in the next run", () => {
    const one = sorts(1);
    expect(one).toBe(3);
    expect(sorts(4)).toBe(one);
    expect(sorts(4)).toBe(one);
  });
});
