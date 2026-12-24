/**
 * Layers over the same rows often need the same statistic, for example a white line under
 * a colored one, or error bars and means. Each statistic keeps its last result for the
 * present pipeline run only, so that rows which change in place never give an old result.
 */
const last = new Map<unknown, { input: object; result: unknown }>();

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
  return sameRecord(a, b, key === "params" ? PAINT_PARAMS : NO_KEYS);
}

/** Nothing writes to a result: a position or a transform makes its own columns. */
export function sharedStat<Input extends object, Result>(
  stat: (input: Input) => Result,
  input: Input,
): Result {
  const known = last.get(stat);
  if (known !== undefined && sameRecord(known.input, input, NO_KEYS)) return known.result as Result;
  const result = stat(input);
  last.set(stat, { input, result });
  return result;
}

export function clearSharedStats(): void {
  last.clear();
}
