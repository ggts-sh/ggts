import { describe, expect, it, spyOn } from "bun:test";

import { buildCandidateStore } from "../../src/candidate-store.ts";
import type { CellValue } from "../../src/table.ts";
import { sceneWithPoints } from "./fixtures.ts";

/** One series for each mark, so a group lists every mark with the same x value. */
const storeOf = (values: readonly CellValue[]) =>
  buildCandidateStore(sceneWithPoints(values.map((_, i) => [10, 5 * i])), {
    datum: ({ rowIndex }) => ({ xValue: values[rowIndex!]!, yValue: 1, seriesId: rowIndex! }),
  });

describe("axis values of the candidate store", () => {
  it("are linked by value at the first group, not at the first hover", () => {
    const store = storeOf(Array.from({ length: 200 }, (_, i) => i % 100));
    const set = spyOn(Map.prototype, "set");
    try {
      expect(store.nearest(10, 50, { mode: "xy", maxDistance: 10 })).not.toBeNull();
      expect(set.mock.calls.length).toBeLessThan(20);
      expect(store.group(7, "x")?.memberIds).toEqual(new Uint32Array([7, 107]));
      const linked = set.mock.calls.length;
      expect(linked).toBeGreaterThanOrEqual(100);
      expect(store.group(8, "x")?.memberIds).toEqual(new Uint32Array([8, 108]));
      expect(set.mock.calls.length).toBeLessThan(linked + 5);
    } finally {
      set.mockRestore();
    }
  });

  it("group a date with its time, and keep numbers, texts, and booleans apart", () => {
    const values = [new Date(1), 1, "1", true, "true", 0, -0, false, "", new Date(1)];
    const store = storeOf(values);
    const members = values.map((_, id) => [...store.group(id, "x")!.memberIds]);
    const same = [0, 1, 9];
    expect(members).toEqual([same, same, [2], [3], [4], [5, 6], [5, 6], [7], [8], same]);
    expect(store.group(0, "x")).toMatchObject({
      axisValue: new Date(1),
      token: { kind: "number", value: 1 },
    });
    expect(store.group(6, "x")!.axisValue).toBe(0);
    expect(store.candidate(6)!.xValue).toBe(0);
  });

  it("keep their value without a group when they have no place on the axis", () => {
    const values = [Number.NaN, Infinity, new Date(Number.NaN), null];
    const store = storeOf(values);
    values.forEach((value, id) => {
      expect(store.group(id, "x")).toBeNull();
      expect(store.candidate(id)).toMatchObject({ xValue: value, xToken: null });
    });
  });

  it("do not follow a date that changes after the build", () => {
    const at = new Date(5);
    const store = storeOf([at]);
    expect(store.candidate(0)!.xValue).toEqual(new Date(5));
    at.setTime(9);
    (store.candidate(0)!.xValue as Date).setTime(9);
    expect(store.candidate(0)!.xValue).toEqual(new Date(5));
  });

  it("do not follow an invalid date that a reader changes", () => {
    const store = storeOf([new Date(Number.NaN)]);
    (store.candidate(0)!.xValue as Date).setTime(5);
    expect(store.candidate(0)!.xToken).toBeNull();
  });

  it("are read without a copy of each date", () => {
    const store = storeOf(Array.from({ length: 200 }, (_, i) => new Date(i % 100)));
    store.candidate(0); // the build copies each date one time
    const NativeDate = globalThis.Date;
    let made = 0;
    globalThis.Date = class extends NativeDate {
      static override [Symbol.hasInstance](value: unknown): boolean {
        return value instanceof NativeDate;
      }
      constructor(value: number) {
        super(value);
        made++;
      }
    } as DateConstructor;
    try {
      expect(store.group(7, "x")?.memberIds).toEqual(new Uint32Array([7, 107]));
    } finally {
      globalThis.Date = NativeDate;
    }
    expect(made).toBeLessThan(5);
  });
});
