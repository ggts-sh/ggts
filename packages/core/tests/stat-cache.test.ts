import { describe, expect, it, spyOn } from "bun:test";
import { aes, gg } from "@ggts-sh/spec";
import { fromAny } from "@total-typescript/shoehorn";

import * as grouping from "../src/grouping.js";
import {
  getGeomBatchBuilder,
  getGeomHooks,
  registerGeomBatch,
} from "../src/pipeline/geometry-registry.js";
import { buildNonIdentityFrame } from "../src/pipeline/frame-stats.js";
import { registerStatFrame } from "../src/pipeline/frame-stats-registry.js";
import { cachedStat, createStatCache } from "../src/pipeline/stat-cache.js";
import type { LayerBinding, LayerFrame } from "../src/pipeline/types.js";
import * as density2d from "../src/stats/density-2d.js";
import { ColumnTable } from "../src/table.js";
import { preparePipeline, registerAll, runPipeline } from "../src/index.js";

describe("createStatCache", () => {
  it("runs directly without copying when cache is undefined (single-layer runs)", () => {
    const output = new Float64Array([1, 2, 3]);
    let runs = 0;
    const fn = () => {
      runs++;
      return output;
    };
    const key = { x: new Float64Array([1, 2]) };
    expect(cachedStat(undefined, fn, key)).toBe(output);
    expect(cachedStat(undefined, fn, key)).toBe(output);
    expect(runs).toBe(2);
  });

  it("reuses interleaved entries up to the slot bound and evicts least recently used", () => {
    const cache = createStatCache(3);
    let runs = 0;
    const fn = (input: { k: number }) => ({ k: input.k, run: ++runs });

    const a1 = cachedStat(cache, fn, { k: 1 });
    const b1 = cachedStat(cache, fn, { k: 2 });
    const c1 = cachedStat(cache, fn, { k: 3 });
    expect(runs).toBe(3);

    // Touch k=1 so k=2 becomes the least recently used slot.
    expect(cachedStat(cache, fn, { k: 1 })).toEqual(a1);
    expect(cachedStat(cache, fn, { k: 3 })).toEqual(c1);
    expect(runs).toBe(3);

    // Adding k=4 evicts k=2 (LRU), while k=1 and k=3 remain cached.
    cachedStat(cache, fn, { k: 4 });
    expect(runs).toBe(4);
    expect(cachedStat(cache, fn, { k: 1 })).toEqual(a1);
    expect(cachedStat(cache, fn, { k: 3 })).toEqual(c1);
    expect(runs).toBe(4);

    // Re-running k=2 is a miss because it was evicted.
    const b2 = cachedStat(cache, fn, { k: 2 });
    expect(b2.run).not.toBe(b1.run);
    expect(runs).toBe(5);
  });

  it("does not strip paint-named keys inside params", () => {
    const cache = createStatCache();
    let runs = 0;
    const fn = (input: { params: { width?: number; size?: number; linewidth?: number } }) => ({
      run: ++runs,
      width: input.params.width,
    });
    const first = cachedStat(cache, fn, { params: { width: 1 } });
    expect(cachedStat(cache, fn, { params: { width: 2 } }).run).not.toBe(first.run);
    expect(cachedStat(cache, fn, { params: { size: 3 } }).run).not.toBe(first.run);
    expect(cachedStat(cache, fn, { params: { linewidth: 4 } }).run).not.toBe(first.run);
    expect(runs).toBe(4);
  });

  it("clones Date cells and DataView outputs on store and hit", () => {
    const cache = createStatCache();
    let runs = 0;
    const fn = (_input: { key: string }) => {
      runs++;
      const view = new DataView(new ArrayBuffer(4));
      view.setUint8(0, 42);
      return {
        dates: [new Date(Date.UTC(2025, 0, 1))],
        nested: { view },
      };
    };

    const first = cachedStat(cache, fn, { key: "a" });
    first.dates[0]!.setUTCFullYear(1999);
    first.nested.view.setUint8(0, 99);

    const second = cachedStat(cache, fn, { key: "a" });
    expect(runs).toBe(1);
    expect(second.dates[0]!.getUTCFullYear()).toBe(2025);
    expect(second.nested.view.getUint8(0)).toBe(42);
    expect(second.dates[0]).not.toBe(first.dates[0]);
    expect(second.nested.view).not.toBe(first.nested.view);
  });

  it("snapshots mutable input arrays, typed arrays, Dates, and DataViews on miss", () => {
    const cache = createStatCache();
    let runs = 0;
    const fn = (input: {
      xs: Float64Array;
      arr: (number | Date)[];
      view: DataView;
      params: { h: number[] };
    }) => ({
      run: ++runs,
      x0: input.xs[0],
      time: (input.arr[0] as Date).getTime(),
      byte: input.view.getUint8(0),
      h1: input.params.h[1],
    });

    const date = new Date(Date.UTC(2025, 0, 1));
    const view = new DataView(new ArrayBuffer(2));
    view.setUint8(0, 7);
    const input = {
      xs: Float64Array.of(1, 2),
      arr: [date, 5],
      view,
      params: { h: [2, 2] },
    };

    expect(cachedStat(cache, fn, input).run).toBe(1);
    expect(cachedStat(cache, fn, input).run).toBe(1);

    input.xs[0] = 9;
    expect(cachedStat(cache, fn, input)).toMatchObject({ run: 2, x0: 9 });

    date.setUTCFullYear(2030);
    expect(cachedStat(cache, fn, input)).toMatchObject({ run: 3, time: date.getTime() });

    input.view.setUint8(0, 11);
    expect(cachedStat(cache, fn, input)).toMatchObject({ run: 4, byte: 11 });

    input.params.h[1] = 3;
    expect(cachedStat(cache, fn, input)).toMatchObject({ run: 5, h1: 3 });
  });

  it("distinguishes parameter types, -0 vs 0, typed array kinds, and table instances", () => {
    const cache = createStatCache();
    let runs = 0;
    const fn = (_input: unknown) => ++runs;

    cachedStat(cache, fn, { h: [1, 2] });
    cachedStat(cache, fn, { h: [1, 2, 3] });
    cachedStat(cache, fn, { h: "1,2" });
    cachedStat(cache, fn, { h: [1, "2"] });
    cachedStat(cache, fn, { h: 0 });
    cachedStat(cache, fn, { h: -0 });
    cachedStat(cache, fn, { a: Float64Array.of(1) });
    cachedStat(cache, fn, { a: Int32Array.of(1) });
    cachedStat(cache, fn, { a: [1] });
    cachedStat(cache, fn, { t: ColumnTable.fromColumns({ x: [1] }) });
    cachedStat(cache, fn, { t: ColumnTable.fromColumns({ x: [1] }) });
    expect(runs).toBe(11);
  });

  it("keeps distinct stat functions in separate slots", () => {
    const cache = createStatCache(1);
    const fnA = (_input: { x: number }) => "A";
    const fnB = (_input: { x: number }) => "B";
    expect(cachedStat(cache, fnA, { x: 1 })).toBe("A");
    expect(cachedStat(cache, fnB, { x: 1 })).toBe("B");
    expect(cachedStat(cache, fnA, { x: 1 })).toBe("A");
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

  it("derives them once for each distinct group specification", () => {
    const thin = layer({ params: { alpha: 0.5 } });
    expect(runs([layer({}), thin, thin]).count).toBe(1);
    expect(runs([layer({}), thin, layer({ aes: { linetype: "h" } })]).count).toBe(2);
    expect(runs([layer({}), layer({ aes: { group: "h" } })]).count).toBe(2);
    expect(runs([layer({}), layer({ data: { columns } })]).count).toBe(2);
    expect(runs([layer({}), thin], { facet: { wrap: "h" } }).count).toBe(4);
  });

  it("derives them once for the bins of a style", () => {
    const wide = layer({ aes: { color: null, linewidth: "v" } });
    const { count } = runs([wide, wide], { scales: { linewidth: { type: "binned" } } });
    expect(count).toBe(1);
  });
});

describe("run-scoped stat caching via runPipeline and preparePipeline", () => {
  registerAll();
  const size = { width: 400, height: 300 };
  const rows = Array.from({ length: 300 }, (_, i) => ({ x: (i * 37) % 101, g: `g${i % 3}` }));
  const densityChart = (layers: { alpha?: number; adjust?: number }[]) => {
    let plot = gg(rows, aes({ x: "x", color: "g" }));
    for (const params of layers) plot = plot.geomDensity(params);
    return plot.spec();
  };
  const countDensitySorts = (layers: { alpha?: number; adjust?: number }[]) => {
    const sort = spyOn(Float64Array.prototype, "toSorted");
    try {
      runPipeline(densityChart(layers), size);
      return sort.mock.calls.length;
    } finally {
      sort.mockRestore();
    }
  };

  it("reuses density across paint-only variants and recomputes on the next run", () => {
    const one = countDensitySorts([{}]);
    expect(one).toBe(3);
    expect(countDensitySorts([{ alpha: 1 }, { alpha: 0.5 }, { alpha: 0.25 }, { alpha: 0.1 }])).toBe(
      one,
    );
    expect(countDensitySorts([{ alpha: 1 }, { alpha: 0.5 }])).toBe(one);
  });

  it("reuses three-layer interleaved density runs without thrashing", () => {
    const one = countDensitySorts([{ adjust: 1 }]);
    // Alternating adjust=1, adjust=2, adjust=1 must compute only 2 variants, not 3.
    expect(countDensitySorts([{ adjust: 1 }, { adjust: 2 }, { adjust: 1 }])).toBe(one * 2);
  });

  it("isolates cache state when a prior run throws mid-grid", () => {
    const original = getGeomBatchBuilder("density")!;
    const hooks = getGeomHooks("density") ?? {};
    const one = countDensitySorts([{ adjust: 1 }]);
    try {
      registerGeomBatch("density", original, {
        ...hooks,
        frame: (binding) => {
          if (binding.index === 1) throw new Error("boom");
          return null;
        },
      });
      expect(() =>
        runPipeline(densityChart([{ adjust: 1 }, { adjust: 1 }, { adjust: 1 }]), size),
      ).toThrow("boom");
    } finally {
      registerGeomBatch("density", original, hooks);
    }

    // Both a fresh runPipeline and preparePipeline must recompute cleanly with no leaked cache.
    expect(countDensitySorts([{ adjust: 1 }])).toBe(one);
    const sort = spyOn(Float64Array.prototype, "toSorted");
    try {
      const atSize = preparePipeline(densityChart([{ adjust: 1 }, { adjust: 1 }]), {});
      atSize(size);
      expect(sort.mock.calls.length).toBe(one);
    } finally {
      sort.mockRestore();
    }
  });
});

describe("2D density caching through runPipeline", () => {
  registerAll();
  const size = { width: 400, height: 300 };
  const cloud = Array.from({ length: 60 }, (_, i) => ({
    x: Math.sin(i * 1.3) * 3 + Math.cos(i * i * 1.3),
    y: Math.sin(i * 2.1) * 3 + Math.cos(i * i * 2.1),
  }));

  const countExps = (spec: ReturnType<typeof fromAny>) => {
    const exp = spyOn(Math, "exp");
    try {
      const model = runPipeline(spec, size);
      return { calls: exp.mock.calls.length, model };
    } finally {
      exp.mockRestore();
    }
  };

  it("shares surfaces across three interleaved density_2d and density_2d_filled layers", () => {
    const one = countExps(
      fromAny({
        data: { values: cloud },
        aes: { x: "x", y: "y" },
        layers: [{ geom: "density_2d_filled", params: { n: 20, bins: 4 } }],
      }),
    ).calls;
    const other = countExps(
      fromAny({
        data: { values: cloud },
        aes: { x: "x", y: "y" },
        layers: [{ geom: "density_2d", params: { n: 25, bins: 4 } }],
      }),
    ).calls;
    expect(one).toBeGreaterThan(0);
    expect(other).toBeGreaterThan(0);

    const interleaved = countExps(
      fromAny({
        data: { values: cloud },
        aes: { x: "x", y: "y" },
        layers: [
          { geom: "density_2d_filled", params: { n: 20, bins: 4 } },
          { geom: "density_2d", params: { n: 25, bins: 4 } },
          { geom: "density_2d", params: { n: 20, bins: 6 } },
        ],
      }),
    );
    expect(interleaved.calls).toBe(one + other);
  });

  it("isolates consecutive runPipeline calls in the same synchronous turn", () => {
    const spec = fromAny({
      data: { values: cloud },
      aes: { x: "x", y: "y" },
      layers: [{ geom: "density_2d", params: { n: 20, bins: 4 } }],
    });
    const first = countExps(spec).calls;
    const second = countExps(spec).calls;
    expect(first).toBeGreaterThan(0);
    expect(second).toBe(first);
  });

  it("does not copy single-layer input arrays when caching is disabled", () => {
    const slice = spyOn(Float64Array.prototype, "slice");
    try {
      runPipeline(
        fromAny({
          data: { values: cloud },
          aes: { x: "x", y: "y" },
          layers: [{ geom: "density_2d", params: { n: 20, bins: 4 } }],
        }),
        size,
      );
      expect(slice).toHaveBeenCalledTimes(0);
    } finally {
      slice.mockRestore();
    }
  });

  it("caches null surfaces for invalid bandwidths and distinguishes colliding parameter shapes", () => {
    const compute = spyOn(density2d, "computeDensity2dSurfaces");
    try {
      const invalid = runPipeline(
        fromAny({
          data: { values: cloud },
          aes: { x: "x", y: "y" },
          layers: [
            { geom: "density_2d", params: { n: 20, h: [] } },
            { geom: "density_2d", params: { n: 20, h: [] } },
          ],
        }),
        size,
      );
      expect(invalid.warnings.filter((w) => w.code === "density-2d-group-dropped")).toHaveLength(2);
      expect(compute).toHaveBeenCalledTimes(1);

      compute.mockClear();
      runPipeline(
        fromAny({
          data: { values: cloud },
          aes: { x: "x", y: "y" },
          layers: [
            { geom: "density_2d", params: { n: 20, h: [1, 2] } },
            { geom: "density_2d", params: { n: 20, h: [1, 2, 3] } },
            { geom: "density_2d", params: { n: 20, h: "1,2" } },
            { geom: "density_2d", params: { n: 20, h: [1, "2"] } },
            { geom: "density_2d", params: { n: 20, h: 0 } },
            { geom: "density_2d", params: { n: 20, h: -0 } },
          ],
        }),
        size,
      );
      expect(compute).toHaveBeenCalledTimes(6);
    } finally {
      compute.mockRestore();
    }
  });
});

describe("custom geom mutation safety", () => {
  registerAll();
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

  it("isolates Date cell mutations across cached stat layers", () => {
    const original = getGeomBatchBuilder("bar")!;
    const hooks = getGeomHooks("bar") ?? {};
    const d1 = new Date(Date.UTC(2025, 0, 1));
    const d2 = new Date(Date.UTC(2025, 0, 2));
    const seenYears: number[][] = [];
    const spec = fromAny({
      data: { values: [{ d: d1 }, { d: d1 }, { d: d2 }] },
      aes: { x: "d" },
      layers: [
        { geom: "bar", stat: "count" },
        { geom: "bar", stat: "count" },
      ],
    });
    try {
      registerGeomBatch("bar", (frame, ...rest) => {
        const dates = frame.xValues as Date[] | null;
        if (dates !== null) {
          seenYears.push(dates.map((d) => d.getUTCFullYear()));
          if (frame.binding.index === 0) {
            dates[0]!.setUTCFullYear(1999);
          }
        }
        return original(frame, ...rest);
      });
      runPipeline(spec, { width: 400, height: 300 });
      expect(seenYears).toEqual([
        [2025, 2025],
        [2025, 2025],
      ]);
      // Original input Date instance must also remain untouched.
      expect(d1.getUTCFullYear()).toBe(2025);
    } finally {
      registerGeomBatch("bar", original, hooks);
    }
  });

  it("recomputes when a prior layer hook mutates an input Date in place", () => {
    const original = getGeomBatchBuilder("bar")!;
    const hooks = getGeomHooks("bar") ?? {};
    const d1 = new Date(Date.UTC(2025, 0, 1));
    const d2 = new Date(Date.UTC(2025, 0, 2));
    const seenYears: number[][] = [];
    const spec = fromAny({
      data: { values: [{ d: d1 }, { d: d1 }, { d: d2 }] },
      aes: { x: "d" },
      layers: [
        { geom: "bar", stat: "count" },
        { geom: "bar", stat: "count" },
      ],
    });
    try {
      registerGeomBatch(
        "bar",
        (frame, ...rest) => {
          const dates = frame.xValues as Date[] | null;
          if (dates !== null) seenYears.push(dates.map((d) => d.getUTCFullYear()));
          return original(frame, ...rest);
        },
        {
          ...hooks,
          frame: (binding) => {
            if (binding.index === 1) d1.setUTCFullYear(2030);
            return null;
          },
        },
      );
      runPipeline(spec, { width: 400, height: 300 });
      expect(seenYears).toEqual([
        [2025, 2025],
        [2030, 2025],
      ]);
    } finally {
      registerGeomBatch("bar", original, hooks);
    }
  });
});

describe("registerStatFrame compatibility adapter", () => {
  it("forwards all FrameContext fields to 8-argument builders", () => {
    const received: unknown[] = [];
    const statName = "_compat_stat_2290";
    registerStatFrame(
      statName,
      (binding, table, groups, warnings, advisories, binRange, functionDomain, filters) => {
        received.push(
          binding.index,
          table.rowCount,
          groups,
          warnings,
          advisories,
          binRange,
          functionDomain,
          filters,
        );
        return null;
      },
    );
    const warnings = [{ code: "w", message: "m" }];
    const advisories = [{ code: "a", path: "p", chosen: "c", howToOverride: "h" }];
    const binRange: [number, number] = [0, 10];
    const functionDomain: [number, number] = [1, 2];
    const rowFilters = [
      { scale: "color" as const, field: "g", mode: "exclude" as const, values: ["a"] },
    ];
    const table = ColumnTable.fromRows([{ x: 1 }]);
    const binding = fromAny<LayerBinding>({ index: 4, layer: { geom: "point", stat: statName } });
    expect(
      buildNonIdentityFrame(binding, table, [0], {
        warnings,
        advisories,
        binRange,
        functionDomain,
        rowFilters,
      }),
    ).toBeNull();
    expect(received).toEqual([
      4,
      1,
      [0],
      warnings,
      advisories,
      binRange,
      functionDomain,
      rowFilters,
    ]);
  });
});
