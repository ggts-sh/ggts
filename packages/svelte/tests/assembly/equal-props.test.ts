/** Copy and comparison of grammar props, which run on each parent update. */
import { sameValue, snapshotValue } from "@ggts-sh/compose/internal";
import { describe, expect, it, vi } from "vitest";

const mapLayer = (rows: number) => ({
  geom: "map",
  params: {
    map: {
      values: Array.from({ length: rows }, (_, i) => ({ long: i, lat: -i, region: `r${i % 9}` })),
    },
  },
});

describe("grammar props", () => {
  it("copies and compares map rows without a list of pairs for each row", () => {
    const layer = mapLayer(500);
    const entries = vi.spyOn(Object, "entries");
    try {
      expect(sameValue(snapshotValue(layer), layer)).toBe(true);
      expect(entries.mock.calls.length).toBeLessThan(10);
    } finally {
      entries.mockRestore();
    }
  });

  it("sees a change in place at any depth", () => {
    const layer = mapLayer(20);
    const kept = snapshotValue(layer);
    layer.params.map.values[19].lat = 7;
    expect(sameValue(kept, layer)).toBe(false);
    layer.params.map.values[19].lat = -19;
    expect(sameValue(kept, layer)).toBe(true);
    layer.params.map.values.pop();
    expect(sameValue(kept, layer)).toBe(false);
  });

  it("keeps rows, class instances, and functions as the same object", () => {
    const data = [{ x: 1 }];
    const date = new Date(0);
    const format = () => "";
    const copy = snapshotValue({ data, date, format }) as Record<string, unknown>;
    expect(copy["data"]).toBe(data);
    expect(copy["date"]).toBe(date);
    expect(copy["format"]).toBe(format);
    expect(sameValue({ data }, { data: [...data] })).toBe(false);
    expect(sameValue({ date }, { date: new Date(0) })).toBe(false);
  });

  it("reads getters and keeps a field named __proto__", () => {
    let size = 1;
    const live = {
      params: {
        get size() {
          return size;
        },
      },
    };
    const kept = snapshotValue(live);
    size = 2;
    expect(kept).toEqual({ params: { size: 1 } });
    expect(sameValue(kept, live)).toBe(false);

    const parsed: unknown = JSON.parse('{"__proto__":{"x":1}}');
    const copy = snapshotValue(parsed) as object;
    expect(Object.keys(copy)).toEqual(["__proto__"]);
    expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
    expect(sameValue(copy, parsed)).toBe(true);
    expect(sameValue(copy, JSON.parse('{"__proto__":{"x":2}}'))).toBe(false);
  });

  it.each([
    [{ a: 1 }, { a: 1, b: 2 }],
    [{ a: 1, b: undefined }, { a: 1 }],
    [{ a: undefined }, { b: undefined }],
    [
      { a: 1, b: 2 },
      { b: 2, a: 1 },
    ],
    [[1, 2], [1]],
    [Object.assign([], { 1: 1 }), [5, 1]],
    [[], {}],
    [{ a: null }, { a: {} }],
    [{ a: 0 }, { a: -0 }],
  ])("tells %j and %j apart", (a, b) => {
    expect(sameValue(a, b)).toBe(false);
    expect(sameValue(b, a)).toBe(false);
    expect(sameValue(a, snapshotValue(a))).toBe(true);
  });
});
