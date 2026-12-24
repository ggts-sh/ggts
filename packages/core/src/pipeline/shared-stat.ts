/**
 * Layers over the same rows often need the same statistic, for example a white line under
 * a colored one, or error bars and means. Most of them need the same groups too. Each
 * statistic keeps its last result for the present pipeline run only, so that rows which
 * change in place never give an old result.
 */
const last = new Map<unknown, { input: object; result: unknown }>();
let sharing = false;

/** Paint values that `params` also holds. No statistic reads them. */
const PAINT_PARAMS: ReadonlySet<string> = new Set([
  "alpha",
  "linetype",
  "linewidth",
  "shape",
  "size",
  "width",
]);
const NO_KEYS: ReadonlySet<string> = new Set();

function isList(value: object): value is ArrayLike<unknown> {
  return Array.isArray(value) || value instanceof Float64Array;
}

/** Other objects, for example a date or a table, are only equal to themselves. */
function isRecord(value: object): boolean {
  return Object.getPrototypeOf(value) === Object.prototype;
}

function sameList(a: ArrayLike<unknown>, b: ArrayLike<unknown>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
}

function sameRecord(a: object, b: object, ignored: ReadonlySet<string>): boolean {
  const other = new Map(Object.entries(b));
  const keys = Object.keys(a).filter((key) => !ignored.has(key));
  return (
    keys.length === [...other.keys()].filter((key) => !ignored.has(key)).length &&
    keys.every(
      (key) =>
        other.has(key) && sameInput((a as Record<string, unknown>)[key], other.get(key), key),
    )
  );
}

function sameInput(a: unknown, b: unknown, key: string): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (isList(a) || isList(b)) return isList(a) && isList(b) && sameList(a, b);
  if (!isRecord(a) || !isRecord(b)) return false;
  return sameRecord(a, b, key === "params" ? PAINT_PARAMS : NO_KEYS);
}

function copyOf(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  if (Array.isArray(value) || ArrayBuffer.isView(value)) return (value as Float64Array).slice();
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, own]) => [key, copyOf(own)]));
}

/**
 * Each layer gets its own columns, because a custom geom can write to its frame. The
 * pipeline does not: a position or a transform makes new columns.
 */
export function sharedStat<Input extends object, Result>(
  stat: (input: Input) => Result,
  input: Input,
): Result {
  if (!sharing) return stat(input);
  const known = last.get(stat);
  if (known !== undefined && sameRecord(known.input, input, NO_KEYS))
    return copyOf(known.result) as Result;
  const result = stat(input);
  last.set(stat, { input, result: copyOf(result) });
  return result;
}

/** Forget all results. A run with one layer keeps none, because no other layer can use them. */
export function resetSharedStats(layers = 0): void {
  last.clear();
  sharing = layers > 1;
}
