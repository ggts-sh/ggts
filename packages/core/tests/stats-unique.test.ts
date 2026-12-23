/**
 * Pure stat_unique first-wins contract (#813).
 */
import { describe, expect, it } from "bun:test";

import { statUnique } from "../src/stats/unique.ts";

type Cells = Parameters<typeof statUnique>[0]["columns"][number];

/** Kept rows of a table that the test writes row by row. */
function keep(rows: readonly Cells[]): readonly number[] {
  const columns = (rows[0] ?? []).map((_, column) => rows.map((row) => row[column]!));
  return statUnique({ n: rows.length, columns }).keep;
}

describe("statUnique", () => {
  it("keeps first row per key in stable ascending order", () => {
    const rows = [
      ["a", 1],
      ["a", 1],
      ["b", 2],
      ["a", 1],
      ["b", 2],
      ["c", 3],
    ];
    expect(keep(rows)).toEqual([0, 2, 5]);
  });

  it("treats null as a distinct key component", () => {
    const rows = [
      ["a", null],
      ["a", 0],
      ["a", null],
    ];
    expect(keep(rows)).toEqual([0, 1]);
  });

  it("collapses NaN keys together", () => {
    expect(keep([[Number.NaN], [1], [Number.NaN]])).toEqual([0, 1]);
  });

  it("collapses -0 with +0 (signed zero is not a distinct key)", () => {
    expect(keep([[0], [-0], [0]])).toEqual([0]);
  });

  it("compares dates by time, and keeps cells of different types apart", () => {
    const rows = [[new Date(5)], [new Date(5)], [new Date(6)], [5], ["5"], [5], [true], ["true"]];
    expect(keep(rows)).toEqual([0, 2, 3, 4, 6, 7]);
    expect(keep([[new Date(5)], ["\u0000date 5"], [new Date(NaN)], [NaN]])).toEqual([0, 1, 2, 3]);
  });

  it("keeps different rows whose joined text would be equal", () => {
    const rows = [
      ["a\u001Fs:b", "c"],
      ["a", "b\u001Fs:c"],
    ];
    expect(keep(rows)).toEqual([0, 1]);
  });

  it("keeps all rows when every key is unique", () => {
    expect(keep([[0], [1], [2]])).toEqual([0, 1, 2]);
  });

  it("collapses all rows when there are no key columns", () => {
    expect(statUnique({ n: 3, columns: [] }).keep).toEqual([0]);
    expect(statUnique({ n: 0, columns: [] }).keep).toEqual([]);
  });
});
