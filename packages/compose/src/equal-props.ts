/**
 * Equality of grammar props. An adapter uses it so that a parent which makes an equal
 * prop object again does not train and draw the plot again. Map rows are part of the
 * props, so both functions can visit 100,000 objects on each parent update.
 */
/** Copy a prop with its live getters. Rows (`data`) stay the same object. */
export function snapshotValue(value: unknown, field?: string): unknown {
  if (field === "data" || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => snapshotValue(item));
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  const copy: Record<string, unknown> = { ...value };
  for (const key of Object.keys(copy)) {
    const item = copy[key];
    if (typeof item === "object") copy[key] = snapshotValue(item, key);
  }
  return copy;
}

/** Equal content. Rows (`data`), functions, and class instances are equal only when they are the same object. */
export function sameValue(a: unknown, b: unknown, field?: string): boolean {
  if (Object.is(a, b)) return true;
  if (
    field === "data" ||
    a === null ||
    b === null ||
    typeof a !== "object" ||
    typeof b !== "object"
  )
    return false;
  const prototype: unknown = Object.getPrototypeOf(a);
  if (prototype !== Object.getPrototypeOf(b)) return false;
  if (Array.isArray(a)) return Array.isArray(b) && sameItems(a, b);
  return (
    prototype === Object.prototype &&
    sameFields(a as Record<string, unknown>, b as Record<string, unknown>)
  );
}

function sameItems(a: readonly unknown[], b: readonly unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!sameValue(a[i], b[i])) return false;
  return true;
}

function sameFields(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const left = Object.keys(a);
  const right = Object.keys(b);
  return (
    left.length === right.length &&
    left.every((key, i) => right[i] === key && sameValue(a[key], b[key], key))
  );
}
