import { describe, expect, it } from "bun:test";

import { encodeKey } from "../src/scales/state.ts";
import { createCellIds } from "../src/stats/cell-ids.ts";
import { statCount } from "../src/stats/count.ts";
import { statSum } from "../src/stats/sum.ts";
import { statSummary } from "../src/stats/summary.ts";
import { statYDensity } from "../src/stats/ydensity.ts";

describe("createCellIds", () => {
  it("gives two cells the same id exactly when their keys are equal", () => {
    const texts = ["a", "", "1", "@n:1", "@null", "NaN", "true"];
    const numbers = [1, 0, -0, NaN, Infinity];
    const dates = [1, 1, 0, NaN, NaN].map((time) => new Date(time));
    const cells = [...texts, ...numbers, true, false, null, ...dates];
    const cellId = createCellIds();
    const ids = [...cells, ...cells].map((cell) => cellId(cell));
    const keys = [...cells, ...cells].map((cell) => encodeKey(cell));
    expect(ids).toEqual(keys.map((key) => [...new Set(keys)].indexOf(key)));
  });
});

describe("statSum", () => {
  it("keeps cells apart when the text of x and y together is equal", () => {
    const { n } = statSum({ x: ["a|b", "a"], y: ["c", "b|c"], groups: [0, 0] });
    expect([...n]).toEqual([1, 1]);
  });
});

describe("groups that are not whole numbers", () => {
  // Fractions: 0.25 and 0 must not meet when a key adds the group and the cell.
  for (const [first, second] of [
    [NaN, NaN],
    [Infinity, Infinity],
    [0.25, 0],
  ] as const) {
    it(`keeps each x apart for the groups ${first} and ${second}`, () => {
      const x = ["a", "a", "b", "b", "c", "c", "d", "d"];
      const groups = x.map((_, row) => (row < 4 ? first : second));
      const y = Float64Array.from([1, 2, 3, 4, 5, 6, 7, 8]);
      const four = ["a", "b", "c", "d"];
      expect(statCount({ x, groups, weights: null }).x).toEqual(four);
      expect(statSum({ x, y: x, groups }).x).toEqual(four);
      expect(statSummary({ x, y, groups }).x).toEqual(four);
      expect([...new Set(statYDensity({ x, y, groups, params: { n: 8 } }).x)]).toEqual(four);
    });
  }
});
