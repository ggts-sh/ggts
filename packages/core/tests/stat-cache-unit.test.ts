import { describe, expect, it } from "bun:test";

import { cachedStat, createStatCache } from "../src/pipeline/stat-cache.js";
import { ColumnTable } from "../src/table.js";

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

    expect(cachedStat(cache, fn, { k: 1 })).toEqual(a1);
    expect(cachedStat(cache, fn, { k: 3 })).toEqual(c1);
    expect(runs).toBe(3);

    cachedStat(cache, fn, { k: 4 });
    expect(runs).toBe(4);
    expect(cachedStat(cache, fn, { k: 1 })).toEqual(a1);
    expect(cachedStat(cache, fn, { k: 3 })).toEqual(c1);
    expect(runs).toBe(4);

    const b2 = cachedStat(cache, fn, { k: 2 });
    expect(b2.run).not.toBe(b1.run);
    expect(runs).toBe(5);
  });

  it("falls back to the default bounded slot count when maxSlots is non-finite", () => {
    const cache = createStatCache(Number.NaN);
    let runs = 0;
    const fn = (input: { k: number }) => ({ k: input.k, run: ++runs });

    for (let k = 0; k < 5; k++) cachedStat(cache, fn, { k });
    expect(runs).toBe(5);
    expect(cachedStat(cache, fn, { k: 0 }).run).toBe(6);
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

  it("clones Date cells and DataView outputs on miss and hit", () => {
    const cache = createStatCache();
    let runs = 0;
    const sourceDate = new Date(Date.UTC(2025, 0, 1));
    const fn = (_input: { key: string }) => {
      runs++;
      const view = new DataView(new ArrayBuffer(4));
      view.setUint8(0, 42);
      return {
        dates: [sourceDate],
        nested: { view },
      };
    };

    const first = cachedStat(cache, fn, { key: "a" });
    first.dates[0]!.setUTCFullYear(1999);
    first.nested.view.setUint8(0, 99);

    const second = cachedStat(cache, fn, { key: "a" });
    expect(runs).toBe(1);
    expect(sourceDate.getUTCFullYear()).toBe(2025);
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

  it("distinguishes top-level non-record inputs as well as nested parameter shapes", () => {
    const cache = createStatCache();
    let runs = 0;
    const fn = (_input: object) => ++runs;

    const v1 = new DataView(new ArrayBuffer(1));
    const v2 = new DataView(new ArrayBuffer(1));
    v2.setUint8(0, 9);
    cachedStat(cache, fn, new Date(1));
    cachedStat(cache, fn, new Date(2));
    cachedStat(cache, fn, v1);
    cachedStat(cache, fn, v2);
    cachedStat(cache, fn, Float64Array.of(1));
    cachedStat(cache, fn, Int32Array.of(1));
    cachedStat(cache, fn, [1]);
    cachedStat(cache, fn, { h: [1, 2] });
    cachedStat(cache, fn, { h: [1, 2, 3] });
    cachedStat(cache, fn, { h: "1,2" });
    cachedStat(cache, fn, { h: [1, "2"] });
    cachedStat(cache, fn, { h: 0 });
    cachedStat(cache, fn, { h: -0 });
    cachedStat(cache, fn, { t: ColumnTable.fromColumns({ x: [1] }) });
    cachedStat(cache, fn, { t: ColumnTable.fromColumns({ x: [1] }) });
    expect(runs).toBe(15);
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
