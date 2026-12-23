/** The kernel sum of small groups: equal to the definition, with few calls of Math.exp. */
import { describe, expect, it, spyOn } from "bun:test";

import { statDensity, type DensityStatInput } from "../src/stats/density.js";

const values = (n: number, value: (i: number) => number) =>
  Float64Array.from({ length: n }, (_, i) => value(i));
/** A cloud without equal distances, so that no two terms of a sum are the same. */
const cloud = (n: number, spread = 1) =>
  values(n, (i) => spread * Math.sin(i * 12.9898) * Math.log(i + 2));

/** The density at each grid point by its definition, with the same ±8·bw window. */
function definition(input: DensityStatInput, grid: Float64Array, bw: number): number[] {
  const weights = input.weights ?? values(input.x.length, () => 1);
  const total = weights.reduce((sum, w) => sum + w, 0);
  return Array.from(grid, (at) => {
    let sum = 0;
    for (const [i, x] of input.x.entries()) {
      const z = (at - x) / bw;
      if (Math.abs(z) <= 8) sum += (weights[i]! / total) * Math.exp(-0.5 * z * z);
    }
    return sum / (bw * Math.sqrt(2 * Math.PI));
  });
}

const cases: [name: string, x: Float64Array, bw: number, more?: Partial<DensityStatInput>][] = [
  ["a cloud", cloud(300), 0.3],
  ["two samples", values(2, (i) => i), 0.4],
  ["a grid step much larger than the bandwidth", cloud(300, 50), 0.05],
  ["a coarse grid", cloud(300), 0.3, { params: { n: 7 } }],
  ["a grid that ends at the data", cloud(300), 0.3, { params: { cut: 0 } }],
  ["a grid inside the data", cloud(300), 0.3, { params: { cut: -1 } }],
  ["a grid of one point", cloud(300), 0.3, { params: { n: 1 } }],
  ["equal samples and a grid without a width", values(5, () => 3), 0.3, { params: { cut: 0 } }],
  ["groups that are far apart", values(300, (i) => (i % 2) * 1000 + Math.sin(i)), 0.3],
  ["weights, some of them zero", cloud(300), 0.3, { weights: values(300, (i) => i % 4) }],
];

describe("statDensity: kernel sum of small groups", () => {
  it.each(cases)("%s: equals the definition", (_, x, bw, more = {}) => {
    const input = { x, groups: Array.from(x, () => 0), ...more, params: { ...more.params, bw } };
    const result = statDensity(input);
    const want = definition(input, result.x, bw);
    const peak = Math.max(...want);
    expect(peak).toBeGreaterThan(0);
    for (const [k, density] of result.density.entries())
      expect(Math.abs(density - want[k]!)).toBeLessThan(1e-12 * peak);
  });

  it("is zero on a grid that no sample reaches", () => {
    const params = { bw: 1, cut: -20 };
    const result = statDensity({ x: Float64Array.of(0, 100), groups: [0, 0], params });
    expect([...result.density, ...result.scaled].every((value) => value === 0)).toBe(true);
  });

  it("calls Math.exp a few times for each sample, not for each grid point", () => {
    const x = cloud(1000);
    const exp = spyOn(Math, "exp");
    statDensity({ x, groups: Array.from(x, () => 0) });
    const calls = exp.mock.calls.length;
    exp.mockRestore();
    expect(calls).toBeGreaterThan(0);
    expect(calls).toBeLessThan(x.length * 5);
  });
});
