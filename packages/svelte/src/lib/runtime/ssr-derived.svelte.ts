/**
 * SSR-safe derived: Svelte 5.33's one-pass SSR can cache a construction-time
 * empty registry before declaration children initialize. The server branch
 * recomputes on EVERY read (never caches); client reads keep normal rune
 * dependency tracking. Call during component init (or an effect root) only.
 */
export function ssrSafeDerived<T>(compute: () => T): () => T {
  const derived = $derived.by(compute);
  return () => (typeof window === "undefined" ? compute() : derived);
}
