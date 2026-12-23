/**
 * LOESS statistics — exact δ2 = tr(((I−L)ᵀ(I−L))²) over a dense influence
 * matrix L, plus the size gate that falls back to the δ1 approximation.
 * The sums must stay bit-identical (R parity fixtures pin the bits).
 */

/** Exact-δ2 size limit (above it, df falls back to δ1). */
export const DELTA2_EXACT_LIMIT = 300;

/**
 * δ2 = tr(((I−L)ᵀ(I−L))²) = ‖(I−L)ᵀ(I−L)‖²_F over a dense L (n ≤ limit).
 * The product is symmetric, so only c ≥ r is summed. Four sums run side by side.
 * Each sum still adds its terms in the order of k, so the bits do not change.
 */
export function exactDelta2(dense: Float64Array, n: number): number {
  // Column r of I − L in one block. Its values from starts[r] to ends[r] are not 0.
  const columns = new Float64Array(n * n);
  for (let k = 0; k < n; k++)
    for (let r = 0; r < n; r++) columns[r * n + k] = (k === r ? 1 : 0) - dense[k * n + r]!;
  const starts = new Uint16Array(n);
  const ends = new Uint16Array(n);
  for (let r = 0; r < n; r++) {
    const column = columns.subarray(r * n, r * n + n);
    ends[r] = column.findLastIndex((value) => value !== 0) + 1;
    if (ends[r]! > 0) starts[r] = column.findIndex((value) => value !== 0);
  }
  const b = new Float64Array(n * n);
  for (let r = 0; r < n; r++) {
    const column = columns.subarray(r * n, r * n + n);
    let c = r;
    for (; c + 3 < n; c += 4) {
      // Outside of both columns, each term is 0.
      const from = Math.max(
        starts[r]!,
        Math.min(starts[c]!, starts[c + 1]!, starts[c + 2]!, starts[c + 3]!),
      );
      const to = Math.min(ends[r]!, Math.max(ends[c]!, ends[c + 1]!, ends[c + 2]!, ends[c + 3]!));
      let v0 = 0;
      let v1 = 0;
      let v2 = 0;
      let v3 = 0;
      for (let k = from; k < to; k++) {
        const value = column[k]!;
        const i = c * n + k;
        v0 += value * columns[i]!;
        v1 += value * columns[i + n]!;
        v2 += value * columns[i + 2 * n]!;
        v3 += value * columns[i + 3 * n]!;
      }
      b[r * n + c] = v0;
      b[r * n + c + 1] = v1;
      b[r * n + c + 2] = v2;
      b[r * n + c + 3] = v3;
    }
    for (; c < n; c++) {
      let v = 0;
      for (let k = starts[r]!; k < ends[r]!; k++) v += column[k]! * columns[c * n + k]!;
      b[r * n + c] = v;
    }
    for (let left = 0; left < r; left++) b[r * n + left] = b[left * n + r]!;
  }
  let delta2 = 0;
  for (let i = 0; i < n * n; i++) delta2 += b[i]! * b[i]!;
  return delta2;
}
