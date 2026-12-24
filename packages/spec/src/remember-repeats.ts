/** Remembers the results of `compute` for keys that repeat. */
export function rememberRepeats<Key extends string | number, Value extends string | object>(
  compute: (key: Key) => Value,
): (key: Key) => Value {
  const cache = new Map<Key, Value>();
  // Hits let the cache grow fast, misses slowly: for keys that never repeat, it costs more
  // than the work.
  let limit = 256;
  let low: Key | undefined;
  let high: Key | undefined;
  return (key) => {
    // A key outside the range of all keys before it cannot be in the cache. Data in the order
    // of time has only such keys, and a lookup must hash each new text.
    if (low === undefined || high === undefined) low = high = key;
    else if (key > high) high = key;
    else if (key < low) low = key;
    else {
      const cached = cache.get(key);
      if (cached !== undefined) {
        limit += 4;
        return cached;
      }
    }
    const value = compute(key);
    limit += 1 / 64;
    if (cache.size < limit) cache.set(key, value);
    return value;
  };
}
