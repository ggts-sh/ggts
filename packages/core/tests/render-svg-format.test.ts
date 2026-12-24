import { describe, expect, test } from "bun:test";

import { pathText, px, startPath, writePoint } from "../src/render-svg-format.js";
import { pathData } from "../src/render-svg-marks.js";

/** The definition of the format: two decimals, no trailing zeros, no -0. */
function reference(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? "0" : String(r);
}

const EDGE_CASES = [
  0,
  -0,
  0.004,
  0.005,
  1.005,
  -0.004,
  -0.005,
  -0.006,
  -0.3,
  -12.05,
  9.999,
  99.995,
  999.999,
  1000,
  12_345.678,
  9_999_999.99,
  10_000_000,
  10_000_000.01,
  -10_000_000.01,
  1e21,
  -1e300,
  Number.NaN,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
];

function values(): number[] {
  const out = [...EDGE_CASES];
  // Each hundredth near zero, then a coarse sweep of plot-size values.
  for (let i = -20_000; i <= 20_000; i++) out.push(i / 100, i / 997);
  for (let i = 0; i < 20_000; i++) out.push(i * 1.2345);
  return out;
}

describe("px", () => {
  test("agrees with the reference format for all values", () => {
    expect(values().filter((n) => px(n) !== reference(n))).toEqual([]);
  });
});

describe("path text", () => {
  test("agrees with px for all values, across buffer flushes", () => {
    const all = values();
    let expected = "";
    startPath();
    for (let i = 0; i < all.length; i++) {
      const command = i === 0 ? "M" : "L";
      expected += `${command}${reference(all[i]!)} ${reference(-all[i]!)}`;
      writePoint(i === 0 ? 77 : 76, all[i]!, -all[i]!);
    }
    expect(pathText() === expected).toBe(true);
  });

  test("holds no points of a path that failed", () => {
    const invalid = [1, 2, 3, 4, 5n, 6] as unknown as Float32Array;
    expect(() => pathData(invalid, 0, 3, "linear")).toThrow();
    expect(pathData(Float32Array.of(7, 8, 9, 10), 0, 2, "linear")).toBe("M7 8L9 10");
  });
});
