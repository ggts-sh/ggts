import { buildCandidateCoincidence } from "./candidate-store-coincidence.js";
import { sortRowsByKey } from "./sort-rows.js";

type CandidateOrdersInput = {
  readonly n: number;
  readonly panelIds: Uint32Array;
  readonly xs: Float32Array;
  readonly ys: Float32Array;
  readonly anyNonFiniteAnchor: boolean;
};

export type CandidateOrders = {
  /** Ids by panel, then y, then x: the order of keyboard moves. */
  traversal(): Uint32Array;
  /** Dense inverse of `traversal`: candidate id → sequential rank (O(1) next/previous). */
  traversalRank(): Uint32Array;
  /** Ids by panel, then x, for left/right moves (O(log n + k)). */
  orderByX(): Uint32Array;
  coincidence(): ReturnType<typeof buildCandidateCoincidence>;
};

/**
 * Sorted orders of all candidates. Keyboard moves, rectangle queries, and searches
 * along filled spans read them; a hover on other marks does not, so each order is
 * built at its first use.
 */
export function createLazyCandidateOrders(input: CandidateOrdersInput): CandidateOrders {
  const { n, panelIds, xs, ys, anyNonFiniteAnchor } = input;
  let traversal: Uint32Array | undefined;
  let traversalRank: Uint32Array | undefined;
  let orderByX: Uint32Array | undefined;
  let coincidence: ReturnType<typeof buildCandidateCoincidence> | undefined;

  /** Ids by the last list of keys, then by the one before it; positions that are not finite last. */
  const idsBy = (...columns: Float32Array[]): Uint32Array => {
    const ids = Uint32Array.from({ length: n }, (_, id) => id);
    for (const column of columns)
      sortRowsByKey(
        ids,
        anyNonFiniteAnchor ? column.map((v) => (Number.isFinite(v) ? v : Infinity)) : column,
      );
    sortRowsByKey(ids, panelIds);
    return ids;
  };

  const buildTraversalRank = (order: Uint32Array): Uint32Array => {
    const rank = new Uint32Array(n);
    for (let i = 0; i < n; i++) rank[order[i]!] = i;
    return rank;
  };

  const orders: CandidateOrders = {
    traversal: () => (traversal ??= idsBy(xs, ys)),
    traversalRank: () => (traversalRank ??= buildTraversalRank(orders.traversal())),
    orderByX: () => (orderByX ??= idsBy(xs)),
    coincidence: () =>
      (coincidence ??= buildCandidateCoincidence({
        n,
        panelIds,
        xs,
        ys,
        traversal: orders.traversal(),
        anyNonFiniteAnchor,
      })),
  };
  return orders;
}
