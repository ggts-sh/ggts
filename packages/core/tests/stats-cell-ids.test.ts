import { describe, expect, it } from "bun:test";

import { encodeKey } from "../src/scales/state.ts";
import { createCellIds } from "../src/stats/cell-ids.ts";
import { statSum } from "../src/stats/sum.ts";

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
