import { describe, expect, it } from "bun:test";

import { exactDelta2 } from "../src/stats/loess-statistics.ts";

/** A smoother with a window of `q` weights in each row, as a loess fit makes it. */
function smoother(n: number, q: number): Float64Array {
  const dense = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    const start = Math.max(0, Math.min(n - q, i - (q >> 1)));
    for (let j = 0; j < q; j++) dense[i * n + start + j] = (Math.sin(i * 7.1 + j * 3.3) + 1.1) / q;
  }
  return dense;
}

/** The sum of squares of RᵀR for R = I − L, straight from the definition. */
function fromDefinition(dense: Float64Array, n: number): number {
  const residual = (k: number, c: number) => (k === c ? 1 : 0) - dense[k * n + c];
  let sum = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let product = 0;
      for (let k = 0; k < n; k++) product += residual(k, r) * residual(k, c);
      sum += product * product;
    }
  }
  return sum;
}

describe("exactDelta2", () => {
  it.each([
    [1, 1],
    [3, 3],
    [4, 2],
    [30, 22],
    [61, 6],
    [83, 83],
  ])("equals the definition bit by bit for %i rows and a window of %i", (n, q) => {
    const dense = smoother(n, q);
    expect(exactDelta2(dense, n)).toBe(fromDefinition(dense, n));
  });

  it("reads each weight once", () => {
    const n = 60;
    let reads = 0;
    const counted = new Proxy(smoother(n, 45), {
      get(target, key) {
        reads++;
        return Reflect.get(target, key) as unknown;
      },
    });
    exactDelta2(counted, n);
    expect(reads).toBeLessThanOrEqual(n * n);
  });
});
