/**
 * Equality of grammar props. An adapter uses it so that a parent which makes an equal
 * prop object again does not train and draw the plot again.
 */
/** Copy a prop with its live getters. Rows (`data`) stay the same object. */
export function snapshotValue(value: unknown, field?: string): unknown {
  if (field === "data" || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => snapshotValue(item));
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, snapshotValue(item, key)]),
  );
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
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (!Array.isArray(a) && Object.getPrototypeOf(a) !== Object.prototype) return false;
  const left = Object.entries(a);
  const right = Object.entries(b);
  return (
    left.length === right.length &&
    left.every(
      ([key, value], index) =>
        right[index]?.[0] === key && sameValue(value, right[index]?.[1], key),
    )
  );
}
