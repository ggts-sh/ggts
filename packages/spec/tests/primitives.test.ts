import { describe, expect, it } from "bun:test";

import { cellToNumber, encodeKey, STAT_COLOR_COLUMNS, STAT_Y_COLUMNS } from "../src/primitives.js";
import { KNOWN_STATS } from "../src/index.js";

describe("shared spec primitives", () => {
  it("coerces cells with cellToNumber consistently", () => {
    expect(cellToNumber(42)).toBe(42);
    expect(cellToNumber(-0)).toBe(-0);
    expect(cellToNumber(Number.NaN)).toBeNaN();
    expect(cellToNumber(new Date("2024-01-01T00:00:00.000Z"))).toBe(
      Date.UTC(2024, 0, 1, 0, 0, 0, 0),
    );
    expect(cellToNumber(true)).toBe(1);
    expect(cellToNumber(false)).toBe(0);
    expect(cellToNumber("2024-01-01")).toBe(Date.UTC(2024, 0, 1));
    expect(cellToNumber("3.5")).toBe(3.5);
    expect(cellToNumber("")).toBeNaN();
    expect(cellToNumber("   ")).toBeNaN();
    expect(cellToNumber("large")).toBeNaN();
    const row: { missing?: unknown } = {};
    expect(cellToNumber(null)).toBeNaN();
    expect(cellToNumber(row.missing)).toBeNaN();
    expect(cellToNumber({})).toBeNaN();
  });

  it("encodes discrete keys without collisions and throws TypeError on non-primitive objects", () => {
    const row: { missing?: unknown } = {};
    expect(encodeKey("1")).toBe("1");
    expect(encodeKey("@n:1")).toBe("@@n:1");
    expect(encodeKey(1)).toBe("@n:1");
    expect(encodeKey(0)).toBe("@n:0");
    expect(encodeKey(-0)).toBe("@n:-0");
    expect(encodeKey(Number.NaN)).toBe("@n:NaN");
    expect(encodeKey(true)).toBe("@b:true");
    expect(encodeKey(false)).toBe("@b:false");
    expect(encodeKey(12n)).toBe("@i:12");
    expect(encodeKey(null)).toBe("@null");
    expect(encodeKey(row.missing)).toBe("@undefined");
    expect(encodeKey(new Date(0))).toBe("@d:0");
    expect(encodeKey(new Date(Number.NaN))).toBe("@d:NaN");

    expect(() => encodeKey({})).toThrow(TypeError);
    expect(() => encodeKey([1, 2])).toThrow(TypeError);
    expect(() => encodeKey(Symbol("x"))).toThrow(TypeError);
    expect(() => encodeKey(() => 1)).toThrow(TypeError);
  });

  it("exposes STAT_Y_COLUMNS totaling KNOWN_STATS and STAT_COLOR_COLUMNS as a subset", () => {
    const known = new Set<string>(KNOWN_STATS);
    expect(new Set(Object.keys(STAT_Y_COLUMNS))).toEqual(known);
    for (const stat of Object.keys(STAT_COLOR_COLUMNS)) {
      expect(known.has(stat)).toBe(true);
    }
    expect(STAT_Y_COLUMNS.count).toEqual(["count"]);
    expect(STAT_Y_COLUMNS.smooth).toEqual([]);
    expect(STAT_COLOR_COLUMNS.density_2d_filled).toEqual(["level", "density"]);
  });
});
