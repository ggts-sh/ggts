/**
 * Run-scoped, bounded statistic cache owned by a single panel-frame grid build.
 *
 * Layers over the same rows often share derived groups or statistics (for example
 * a thick white line under a colored one, or density_2d contours over a filled
 * density_2d_filled surface). Keeping the cache on the stack inside one grid
 * build releases every cached table reference automatically on return or throw.
 *
 * Each layer receives independent deep copies of cached results (copy-on-store
 * and copy-on-hit) so mutating custom geoms cannot corrupt sibling layers, and
 * cached inputs are snapshotted on miss so in-place input mutations invalidate
 * subsequent hits.
 */
const DEFAULT_MAX_SLOTS = 4;

interface CacheSlot {
  input: object;
  result: unknown;
}

export interface StatCache {
  readonly maxSlots: number;
  getOrCompute<Input extends object, Result>(stat: (input: Input) => Result, input: Input): Result;
}

function isTypedArray(value: object): value is Exclude<ArrayBufferView, DataView> {
  return ArrayBuffer.isView(value) && !(value instanceof DataView);
}

/** Other objects (for example a ColumnTable) compare only by identity. */
function isRecord(value: object): boolean {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function sameDataView(a: DataView, b: DataView): boolean {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) {
    if (a.getUint8(i) !== b.getUint8(i)) return false;
  }
  return true;
}

function sameTypedArray(
  a: Exclude<ArrayBufferView, DataView>,
  b: Exclude<ArrayBufferView, DataView>,
): boolean {
  if (a.constructor !== b.constructor) return false;
  const left = a as unknown as ArrayLike<unknown>;
  const right = b as unknown as ArrayLike<unknown>;
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) {
    if (!Object.is(left[i], right[i])) return false;
  }
  return true;
}

function sameArray(a: readonly unknown[], b: readonly unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (i in a !== i in b) return false;
    if (!sameInput(a[i], b[i])) return false;
  }
  return true;
}

function sameRecord(a: object, b: object): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  for (const key of keysA) {
    if (!Object.hasOwn(right, key)) return false;
    if (!sameInput(left[key], right[key])) return false;
  }
  return true;
}

function isPlainObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function sameObject(a: object, b: object): boolean {
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && Object.is(a.getTime(), b.getTime());
  }
  if (a instanceof DataView || b instanceof DataView) {
    return a instanceof DataView && b instanceof DataView && sameDataView(a, b);
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && sameArray(a, b);
  }
  if (isTypedArray(a) || isTypedArray(b)) {
    return isTypedArray(a) && isTypedArray(b) && sameTypedArray(a, b);
  }
  return isRecord(a) && isRecord(b) && sameRecord(a, b);
}

function sameInput(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return Object.is(a.getTime(), b.getTime());
  if (Object.is(a, b)) return true;
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  return sameObject(a, b);
}

function copyDataView(value: DataView): DataView {
  return new DataView(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
}

function cloneValue(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof DataView) return copyDataView(value);
  if (isTypedArray(value)) return (value as Float64Array).slice();
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    out.length = value.length;
    for (let i = 0; i < value.length; i++) {
      if (i in value) out[i] = cloneValue(value[i]);
    }
    return out;
  }
  if (!isRecord(value)) return value;
  const proto: unknown = Object.getPrototypeOf(value);
  const out = Object.create(proto === null ? null : Object.prototype) as Record<string, unknown>;
  for (const [key, own] of Object.entries(value)) out[key] = cloneValue(own);
  return out;
}

/** Create a bounded LRU stat cache scoped to one panel-frame grid build. */
export function createStatCache(maxSlots = DEFAULT_MAX_SLOTS): StatCache {
  const byStat = new Map<unknown, CacheSlot[]>();
  const bound = Math.max(1, maxSlots);

  return {
    maxSlots: bound,
    getOrCompute<Input extends object, Result>(
      stat: (input: Input) => Result,
      input: Input,
    ): Result {
      let slots = byStat.get(stat);
      if (slots !== undefined) {
        for (let i = slots.length - 1; i >= 0; i--) {
          const slot = slots[i]!;
          if (sameRecord(slot.input, input)) {
            if (i !== slots.length - 1) {
              slots.splice(i, 1);
              slots.push(slot);
            }
            return cloneValue(slot.result) as Result;
          }
        }
      }
      const snapshot = cloneValue(input) as Input;
      const result = stat(input);
      if (slots === undefined) {
        slots = [];
        byStat.set(stat, slots);
      } else if (slots.length >= bound) {
        slots.shift();
      }
      slots.push({ input: snapshot, result: cloneValue(result) });
      return cloneValue(result) as Result;
    },
  };
}

/**
 * Run `stat(input)` through `cache` when multi-layer sharing is active, or
 * call `stat(input)` directly with zero snapshot or copy overhead otherwise.
 */
export function cachedStat<Input extends object, Result>(
  cache: StatCache | undefined,
  stat: (input: Input) => Result,
  input: Input,
): Result {
  if (cache === undefined) return stat(input);
  return cache.getOrCompute(stat, input);
}
