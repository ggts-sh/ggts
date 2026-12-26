/**
 * All vertices of a curve share one list of source keys. These helpers read a list one
 * time for the marks that follow each other with the same list.
 */

/** Tells whether a list holds at least one of `wanted`. */
export function createSharedKeyTest<Key>(wanted: {
  has(key: Key): boolean;
}): (keys: readonly Key[]) => boolean {
  let last: readonly Key[] | null = null;
  let isMatch = false;
  return (keys) => {
    if (keys !== last) {
      last = keys;
      isMatch = false;
      // Not `keys.some`: engines have a slow path for it on a frozen list.
      for (const key of keys) {
        if (!wanted.has(key)) continue;
        isMatch = true;
        break;
      }
    }
    return isMatch;
  };
}

/** Adds each list to `target`. */
export function createSharedKeyCollector<Key>(target: Set<Key>): (keys: readonly Key[]) => void {
  let last: readonly Key[] | null = null;
  return (keys) => {
    if (keys === last) return;
    last = keys;
    for (const key of keys) target.add(key);
  };
}
