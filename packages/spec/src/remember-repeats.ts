/** Remembers the results of `compute` for keys that repeat. */
export function rememberRepeats<Key, Value extends string | object>(
  compute: (key: Key) => Value,
): (key: Key) => Value {
  const cache = new Map<Key, Value>();
  // Hits let the cache grow fast, misses slowly: for keys that never repeat, it costs more
  // than the work.
  let limit = 256;
  return (key) => {
    const cached = cache.get(key);
    if (cached !== undefined) {
      limit += 4;
      return cached;
    }
    const value = compute(key);
    limit += 1 / 64;
    if (cache.size < limit) cache.set(key, value);
    return value;
  };
}
