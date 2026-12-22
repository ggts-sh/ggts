/** Epoch-local reference into an interned semantic-lineage store. */
export type LineageRef = number;

/**
 * Interns source-key memberships once per pipeline epoch. The empty lineage,
 * singleton memberships, and shared derived memberships are all referenced by
 * compact integer ids; renderer indices are never promoted to public keys.
 */
export class LineageStore<Key extends PropertyKey = PropertyKey> {
  readonly empty: LineageRef = 0;
  readonly #members: (readonly Key[])[] = [[]];
  readonly #refs = new Map<string, LineageRef>([["", 0]]);
  readonly #ids = new Map<Key, number>();
  /** Identity cache for arrays that cannot change: frozen, or given to `internShared`. */
  readonly #byArray = new WeakMap<object, LineageRef>();
  /** Direct key → ref index for singleton memberships (one per candidate row). */
  readonly #singletonRefs = new Map<Key, LineageRef>();

  intern(keys: Iterable<Key>): LineageRef {
    if (!Array.isArray(keys)) return this.#internMembers(keys);
    // Array.isArray narrows Iterable<Key> to any[] — re-type explicitly so
    // indexed reads stay checked.
    const arr: readonly Key[] = keys;
    // Look the array up before asking whether it is frozen: `Object.isFrozen`
    // walks the array in JavaScriptCore, so guarding a hash lookup with it costs
    // one pass over the members per call. A hit is still sound, because only
    // arrays that cannot change are stored.
    const cached = this.#byArray.get(arr);
    if (cached !== undefined) return cached;
    // Singleton fast path: identity geoms intern [sourceRow] once per
    // candidate, so the general path's Set + sort + join tokenization ran
    // per mark. One Map hit per repeat; first-seen singletons register in
    // #refs under the same token the general path computes, so a membership
    // keeps ONE ref however it is interned.
    if (arr.length === 1) return this.#internSingleton(arr[0]!);
    const ref = this.#internMembers(arr);
    if (Object.isFrozen(arr)) this.#byArray.set(arr, ref);
    return ref;
  }

  /**
   * `intern` for an array that the caller never changes again, such as a group's
   * row list that many marks share. The caller's promise replaces the freeze that
   * `intern` asks for, because JavaScriptCore walks the array to freeze it.
   */
  internShared(keys: readonly Key[]): LineageRef {
    if (keys.length === 1) return this.#internSingleton(keys[0]!);
    const cached = this.#byArray.get(keys);
    if (cached !== undefined) return cached;
    const ref = this.#internMembers(keys);
    this.#byArray.set(keys, ref);
    return ref;
  }

  #internMembers(keys: Iterable<Key>): LineageRef {
    const unique = [...new Set(keys)];
    if (unique.length === 0) return this.empty;
    unique.sort((a, b) => this.#id(a) - this.#id(b));
    const token = unique.map((key) => this.#id(key)).join(",");
    const prior = this.#refs.get(token);
    if (prior !== undefined) return prior;
    const ref = this.#members.length;
    // Not frozen, like singletons: a frozen array is slow to read in JavaScriptCore.
    this.#members.push(unique);
    this.#refs.set(token, ref);
    return ref;
  }

  /**
   * Allocation-free twin of `intern([key])` for the dense-identity hot path
   * (one singleton membership per candidate row). Shares the singleton and
   * token caches with `intern` in both directions, so a membership keeps one
   * ref however it is interned.
   */
  internSingleton(key: Key): LineageRef {
    return this.#internSingleton(key);
  }

  #internSingleton(key: Key): LineageRef {
    const prior = this.#singletonRefs.get(key);
    if (prior !== undefined) return prior;
    const token = String(this.#id(key));
    const shared = this.#refs.get(token);
    if (shared !== undefined) {
      this.#singletonRefs.set(key, shared);
      return shared;
    }
    const ref = this.#members.length;
    // Not frozen: dense identity plots intern one singleton per row, so a
    // freeze per row showed up in profiles. The array is never exposed for
    // mutation (keys() consumers get it read-only by type) — immutable by
    // convention, as with candidate coincident stacks.
    this.#members.push([key]);
    this.#refs.set(token, ref);
    this.#singletonRefs.set(key, ref);
    return ref;
  }

  keys(ref: LineageRef): readonly Key[] {
    return this.#members[ref] ?? this.#members[this.empty]!;
  }

  count(ref: LineageRef): number {
    return this.keys(ref).length;
  }

  get size(): number {
    return this.#members.length;
  }

  #id(key: Key): number {
    let id = this.#ids.get(key);
    if (id === undefined) {
      id = this.#ids.size;
      this.#ids.set(key, id);
    }
    return id;
  }
}
