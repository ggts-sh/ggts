/** Position of the low half of a float64 in a pair of uint32 values on this machine. */
const LOW = new Uint8Array(Uint32Array.of(1).buffer)[0] === 1 ? 0 : 1;
const DIGIT = 2047;

/** Radix sort by the bits of the keys, 11 bits for each pass. */
function radixSort(rows: number[] | Uint32Array, keys: ArrayLike<number>): void {
  const n = rows.length;
  const values = new Float64Array(n);
  const bits = new Uint32Array(values.buffer);
  let from = new Uint32Array(n);
  let to = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    from[i] = i;
    values[i] = keys[rows[i]!]! + 0; // -0 is equal to 0.
    // These changes give the bits the order of the numbers.
    const negative = bits[2 * i + 1 - LOW]! >>> 31 === 1;
    bits[2 * i + 1 - LOW]! ^= negative ? 0xffffffff : 0x80000000;
    if (negative) bits[2 * i + LOW]! ^= 0xffffffff;
  }
  const starts = new Uint32Array(DIGIT + 1);
  for (const half of [LOW, 1 - LOW])
    for (let shift = 0; shift < 32; shift += 11) {
      starts.fill(0);
      for (let i = 0; i < n; i++) starts[(bits[2 * i + half]! >>> shift) & DIGIT]!++;
      if (starts[(bits[half]! >>> shift) & DIGIT] === n) continue;
      let start = 0;
      for (let digit = 0; digit <= DIGIT; digit++) {
        const count = starts[digit]!;
        starts[digit] = start;
        start += count;
      }
      for (let i = 0; i < n; i++) {
        const at = from[i]!;
        to[starts[(bits[2 * at + half]! >>> shift) & DIGIT]!++] = at;
      }
      [from, to] = [to, from];
    }
  for (let i = 0; i < n; i++) to[i] = rows[from[i]!]!;
  for (let i = 0; i < n; i++) rows[i] = to[i]!;
}

/** Sort `rows` by ascending `keys[row]`. Equal keys keep their order. The keys must be finite. */
export function sortRowsByKey(rows: number[] | Uint32Array, keys: ArrayLike<number>): void {
  const n = rows.length;
  let breaks = 0;
  for (let i = 1; i < n; i++) if (keys[rows[i]!]! < keys[rows[i - 1]!]!) breaks++;
  if (breaks === 0) return;
  // The built-in sort is faster for few rows and for rows in a few ordered runs.
  if (n < 1000 || breaks < n / 8 || breaks > (n * 7) / 8) rows.sort((a, b) => keys[a]! - keys[b]!);
  else radixSort(rows, keys);
}

/** The values in ascending order. */
export function ascending(values: Iterable<number>): Float64Array {
  const sorted = Float64Array.from(values);
  return sorted.every((value, i) => i === 0 || value >= sorted[i - 1]!)
    ? sorted
    : sorted.toSorted();
}
