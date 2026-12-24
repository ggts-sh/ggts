import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { aes, gg } from "@ggts-sh/spec";
import { fromAny } from "@total-typescript/shoehorn";

import * as grouping from "../src/grouping.js";
import {
  getGeomBatchBuilder,
  getGeomHooks,
  registerGeomBatch,
} from "../src/pipeline/geometry-registry.js";
import { resetSharedStats, sharedStat } from "../src/pipeline/shared-stat.js";
import type { LayerFrame } from "../src/pipeline/types.js";
import { ColumnTable } from "../src/table.js";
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
    resetSharedStats(2);
  });
  afterEach(() => {
    resetSharedStats();
  });

  it("gives equal inputs one result, also with another line width", () => {
    const first = sharedStat(stat, input());
    expect(sharedStat(stat, input())).toEqual(first);
    expect(sharedStat(stat, input({ params: { n: 5, linewidth: 4 } }))).toEqual(first);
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

  it("gives each layer its own copy of each list", () => {
    const lists = () => ({
      x: Float64Array.of(1, 2),
      ids: [1, 2],
      cut: { binIndex: Int32Array.of(1, 2) },
    });
    const layers = Array.from({ length: 3 }, () => {
      const result = sharedStat(lists, input() as never);
      const before = structuredClone(result);
      for (const list of [result.x, result.ids, result.cut.binIndex]) list.fill(7);
      return before;
    });
    expect(layers).toEqual([lists(), lists(), lists()]);
  });

  it("does not take two dates, or two tables, for equal", () => {
    const own = (value: { of: object }) => value.of;
    for (const make of [() => new Date(0), () => ColumnTable.fromColumns({ x: [1] })]) {
      const [first, second] = [make(), make()];
      expect(sharedStat(own, { of: first })).toBe(first);
      expect(sharedStat(own, { of: second })).toBe(second);
    }
  });

  it("keeps nothing for one layer", () => {
    resetSharedStats(1);
    const result = new Float64Array(3);
    expect(sharedStat(() => result, input())).toBe(result);
    sharedStat(stat, input());
    sharedStat(stat, input());
    expect(runs).toBe(2);
  });

  it("keeps the results of two statistics apart", () => {
    sharedStat(stat, input());
    expect(sharedStat(() => "other", input())).toBe("other");
  });
});

describe("layers that need the same groups", () => {
  const columns = {
    x: [1, 2, 3, 4],
    g: ["a", "b", "a", "b"],
    h: ["u", "u", "v", "v"],
    v: [1, 2, 3, 4],
  };
  const size = { width: 400, height: 300 };
  const layer = (own: Record<string, unknown>) => ({ geom: "line" as const, ...own });
  const runs = (layers: ReturnType<typeof layer>[], rest: Record<string, unknown> = {}) => {
    const derive = spyOn(grouping, "deriveRowGroups");
    try {
      const plot = { data: { columns }, aes: { x: "x", y: "x", color: "g" }, layers, ...rest };
      const model = runPipeline(fromAny(plot), size);
      return { count: derive.mock.calls.length, model };
    } finally {
      derive.mockRestore();
    }
  };

  it("derive them one time for each kind of group", () => {
    const thin = layer({ params: { alpha: 0.5 } });
    expect(runs([layer({}), thin, thin]).count).toBe(1);
    expect(runs([layer({}), thin, layer({ aes: { linetype: "h" } })]).count).toBe(2);
    expect(runs([layer({}), layer({ aes: { group: "h" } })]).count).toBe(2);
    expect(runs([layer({}), layer({ data: { columns } })]).count).toBe(2);
    // Each layer has its own table for a panel, so that no geom can change another layer.
    expect(runs([layer({}), thin], { facet: { wrap: "h" } }).count).toBe(4);
  });

  it("derive them one time for the bins of a style", () => {
    const wide = layer({ aes: { color: null, linewidth: "v" } });
    const { count } = runs([wide, wide], { scales: { linewidth: { type: "binned" } } });
    expect(count).toBe(1);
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

describe("a custom geom that writes to its frame", () => {
  const data = {
    columns: {
      x: Array.from({ length: 40 }, (_, i) => (i * 7) % 23),
      y: Array.from({ length: 40 }, (_, i) => (i * 5) % 19),
      g: Array.from({ length: 40 }, (_, i) => "abc"[i % 3]!),
    },
  };
  const own = { data, aes: { x: "x", y: "y", color: "g" } };
  const binned = { type: "binned" };
  const rowFilters = [{ scale: "color", field: "g", mode: "exclude", values: ["a"] }];

  it.each<[string, string, object, object]>([
    ["a statistic", "density", { data, aes: { x: "x", color: "g" } }, {}],
    ["binned axes", "line", { ...own, scales: { x: binned, y: binned } }, {}],
    ["a filter", "line", own, { rowFilters }],
    ["facets", "line", { ...own, facet: { wrap: "g" } }, {}],
  ])("does not change another layer with %s", (_, geom, plot, options) => {
    const original = getGeomBatchBuilder(geom)!;
    const hooks = getGeomHooks(geom) ?? {};
    const write = (frame: LayerFrame) => {
      if (frame.binding.index !== 0) return;
      for (const column of [frame.xNumeric, frame.yNumeric, frame.ymax]) column?.fill(7);
      for (const column of [frame.groups, frame.inputGroups]) (column as number[]).fill(7);
    };
    const second = () => {
      const spec = fromAny({ ...plot, layers: [{ geom }, { geom }] });
      const { batches } = runPipeline(spec, { width: 400, height: 300, ...options }).scene;
      return batches.filter((batch) => batch.layerIndex === 1);
    };
    const expected = second();
    try {
      registerGeomBatch(geom, (frame, ...rest) => {
        write(frame);
        return original(frame, ...rest);
      });
      expect(second()).toEqual(expected);
      registerGeomBatch(geom, original, {
        ...hooks,
        // These two run before the next layer gets its frame.
        frame: (binding, _table, groups) => {
          if (binding.index === 0) (groups as number[]).fill(7);
          return null;
        },
        expand: write,
      });
      expect(second()).toEqual(expected);
    } finally {
      registerGeomBatch(geom, original, hooks);
    }
  });
});
