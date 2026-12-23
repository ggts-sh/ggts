import { describe, expect, it, spyOn } from "bun:test";

import { fitLinearQuantileRegression, pinballLoss } from "../src/stats/quantile.ts";

const ROWS = 400;
const y = Float64Array.from({ length: ROWS }, (_, i) => 0.1 * i + ((i * 7919) % 401) / 20);

/** The loss of the fit, in units of y. A line does not depend on the origin or the unit of x. */
function lossOf(origin: number, step: number, tau: number): number {
  const x = Float64Array.from({ length: ROWS }, (_, i) => origin + i * step);
  const fit = fitLinearQuantileRegression(x, y, tau)!;
  return pinballLoss(
    y.map((value, i) => value - fit.intercept - fit.slope * x[i]!),
    tau,
  );
}

describe("quantile regression with more than 150 rows", () => {
  it.each([
    ["years", 2000, 1],
    ["parts of a year", 2000, 0.01],
    ["daily timestamps", Date.UTC(2024, 0, 1), 86_400_000],
    ["timestamps of each minute", Date.UTC(2024, 0, 1), 60_000],
    ["a tiny range", 0, 1e-13],
  ])("fits %s as well as the numbers from 0", (_name, origin, step) => {
    for (const tau of [0.1, 0.25, 0.5, 0.75, 0.9])
      expect(lossOf(origin, step, tau)).toBeCloseTo(lossOf(0, 1, tau), 3);
  });

  it("finds the lowest loss of all lines through two points", () => {
    for (const tau of [0.1, 0.5, 0.75]) {
      let lowest = Infinity;
      const residuals = new Float64Array(ROWS);
      for (let i = 0; i < ROWS; i++) {
        for (let j = i + 40; j < ROWS; j += 3) {
          const slope = (y[j]! - y[i]!) / (j - i);
          for (let k = 0; k < ROWS; k++) residuals[k] = y[k]! - y[i]! - slope * (k - i);
          lowest = Math.min(lowest, pinballLoss(residuals, tau));
        }
      }
      expect(lossOf(0, 1, tau)).toBeLessThanOrEqual(lowest + 1e-6);
    }
  });

  for (const [name, start, step] of [
    ["x from 0", 0, 1],
    ["timestamps", Date.UTC(2024, 0, 1), 1000],
  ] as const) {
    it(`ignores one extreme value: ${name}`, () => {
      const n = 151;
      const x = Float64Array.from({ length: n }, (_, i) => start + i * step);
      for (const extreme of [1e30, 1e200, -1e200, 1e308]) {
        const values = Float64Array.from({ length: n }, (_, i) => (i === 3 ? extreme : i * step));
        expect(fitLinearQuantileRegression(x, values, 0.5)!.slope).toBeCloseTo(1, 9);
      }
      const both = Float64Array.from({ length: n }, (_, i) =>
        i === 0 ? -1e308 : i === 1 ? 1e308 : i * step,
      );
      expect(fitLinearQuantileRegression(x, both, 0.5)!.slope).toBeCloseTo(1, 9);
    });
  }

  it("stays finite when the slope of the outer values is above the largest number", () => {
    const x = Float64Array.from({ length: 151 }, (_, i) => i * 1e-320);
    const values = x.map((value, i) => (i === 3 ? 1e308 : value));
    const fit = fitLinearQuantileRegression(x, values, 0.5)!;
    expect(fit.slope).toBeCloseTo(1, 1);
    expect(Number.isFinite(fit.intercept)).toBe(true);
  });

  it("finds a slope that is smaller than the smallest number", () => {
    const x = Float64Array.from({ length: 151 }, (_, i) => i * 1e306);
    const values = Float64Array.from({ length: 151 }, (_, i) => i * Number.MIN_VALUE);
    expect(fitLinearQuantileRegression(x, values, 0.5)!.slope).toBeCloseTo(0, 9);
  });

  it("stays finite when every line through two rows is too steep for a number", () => {
    const x = Float64Array.from({ length: 9 }, (_, i) => i * 1e-53);
    const values = Float64Array.of(-1e289, 1e289, 1e289, 0, 0, -1e289, 1e256, -1e289, 0);
    const fit = fitLinearQuantileRegression(x, values, 0.75)!;
    expect(Number.isFinite(fit.slope)).toBe(true);
    expect(Number.isFinite(fit.intercept)).toBe(true);
  });

  it("reads only the rows of its group", () => {
    const x = Float64Array.from({ length: 100_000 }, (_, i) => i);
    let reads = 0;
    const counted = new Proxy(x, {
      get(target, key) {
        reads++;
        return Reflect.get(target, key) as unknown;
      },
    });
    const rows = Array.from({ length: 200 }, (_, i) => 500 * i);
    expect(fitLinearQuantileRegression(counted, x, 0.5, rows)!.slope).toBeCloseTo(1, 9);
    expect(reads).toBeLessThan(1000);
  });

  it("fits x from the lowest to the highest number", () => {
    const x = Float64Array.from({ length: 151 }, (_, i) => ((2 * i) / 150 - 1) * 1e308);
    expect(fitLinearQuantileRegression(x, x, 0.5)!.slope).toBeCloseTo(1, 9);
  });

  it("does not need more steps with one extreme value", () => {
    const x = Float64Array.from({ length: 2000 }, (_, i) => i);
    const plain = Float64Array.from(x, (value, i) => value + ((i * 7919) % 401) / 20);
    const extreme = plain.with(3, 1e308);
    const steps = (values: Float64Array) => {
      const sign = spyOn(Math, "sign");
      fitLinearQuantileRegression(x, values, 0.5);
      const count = sign.mock.calls.length;
      sign.mockRestore();
      return count;
    };
    expect(steps(extreme)).toBeLessThan(steps(plain) + 10);
  });
});

it("compares few lines for 150 readings with a timestamp each second", () => {
  let reads = 0;
  const counted = new Proxy(y.slice(0, 150), {
    get(target, key) {
      reads++;
      return Reflect.get(target, key) as unknown;
    },
  });
  const seconds = Float64Array.from({ length: 150 }, (_, i) => i * 1000);
  const start = Date.UTC(2024, 0, 1);
  const rows = Array.from(seconds, (_, i) => i);
  const fit = fitLinearQuantileRegression(
    seconds.map((value) => value + start),
    counted,
    0.5,
    rows,
  )!;
  // With x from 1970, rounding hides which slopes cannot win, and y is read 136,500 times.
  expect(reads).toBeLessThan(50_000);
  expect(fit.slope).toBe(fitLinearQuantileRegression(seconds, y.slice(0, 150), 0.5)!.slope);
});
