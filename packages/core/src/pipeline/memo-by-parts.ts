/**
 * Computes a value once per distinct identity list, treating -0 and +0 as distinct.
 */
const NEGATIVE_ZERO = Symbol("negative-zero");

export function memoByParts<T>(): (parts: readonly unknown[], compute: () => T) => T {
  const ids = new Map<unknown, number>();
  const values = new Map<string, T>();
  return (parts, compute) => {
    let key = "";
    for (const part of parts) {
      // Map collapses -0 and +0, so assign -0 a distinct sentinel key.
      const identity = typeof part === "number" && Object.is(part, -0) ? NEGATIVE_ZERO : part;
      let id = ids.get(identity);
      if (id === undefined) ids.set(identity, (id = ids.size));
      key += `${id},`;
    }
    if (values.has(key)) return values.get(key)!;
    const value = compute();
    values.set(key, value);
    return value;
  };
}
