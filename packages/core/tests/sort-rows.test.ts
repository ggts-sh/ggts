import { describe, expect, it, spyOn } from "bun:test";

import { sortRowsByKey } from "../src/sort-rows.js";
import { mulberry32 } from "../src/stats/numeric.js";

const random = mulberry32(11);
const keysOf: Record<string, (i: number) => number> = {
  random: () => random() * 1000 - 500,
  "all sizes": () => (random() - 0.5) * 10 ** (random() * 600 - 300),
  dates: () => 1.6e12 + 864e5 * Math.floor(random() * 300),
  "zeros of both signs": () => [0, -0, 1, -1, 5e-324, -5e-324][Math.floor(random() * 6)]!,
  "largest numbers": () => [Number.MAX_VALUE, -Number.MAX_VALUE, 0][Math.floor(random() * 3)]!,
  ascending: (i) => i,
  descending: (i) => -Math.floor(i / 3),
  runs: (i) => i % 700,
};

describe("sortRowsByKey", () => {
  for (const [name, key] of Object.entries(keysOf))
    it(`sorts as a stable comparison sort: ${name}`, () => {
      for (const n of [0, 1, 2, 999, 1000, 5000]) {
        const keys = Float64Array.from({ length: n * 2 }, (_, i) => key(i));
        // Every other row, last row first, so a row is not its position.
        const rows = Array.from({ length: n }, (_, i) => 2 * (n - 1 - i));
        const want = rows.toSorted((a, b) => (keys[a]! < keys[b]! ? -1 : +(keys[a]! > keys[b]!)));
        const typed = Uint32Array.from(rows);
        sortRowsByKey(rows, keys);
        sortRowsByKey(typed, keys);
        expect(rows).toEqual(want);
        expect([...typed]).toEqual(want);
      }
    });

  it("uses the built-in sort only for few rows and for ordered runs", () => {
    const sortsOf = (n: number, key: (i: number) => number) => {
      const rows = Array.from({ length: n }, (_, i) => i);
      const sort = spyOn(rows, "sort");
      sortRowsByKey(rows, Float64Array.from(rows, key));
      return sort.mock.calls.length;
    };
    expect(sortsOf(5000, () => random())).toBe(0);
    expect(sortsOf(500, () => random())).toBe(1);
    expect(sortsOf(5000, (i) => i % 700)).toBe(1);
    expect(sortsOf(5000, (i) => -i)).toBe(1);
    expect(sortsOf(5000, (i) => i)).toBe(0);
  });
});
