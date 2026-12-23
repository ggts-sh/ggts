import { buildCandidateCoincidence } from "./candidate-store-coincidence.js";

type CandidateOrdersInput = {
  readonly n: number;
  readonly batchIds: Uint32Array;
  readonly primitiveIds: Uint32Array;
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
  const { n, batchIds, primitiveIds, panelIds, xs, ys, anyNonFiniteAnchor } = input;
  let traversal: Uint32Array | undefined;
  let traversalRank: Uint32Array | undefined;
  let orderByX: Uint32Array | undefined;
  let coincidence: ReturnType<typeof buildCandidateCoincidence> | undefined;

  const buildTraversal = (): Uint32Array =>
    Uint32Array.from(
      Array.from({ length: n }, (_, id) => id).toSorted(
        (a, b) =>
          panelIds[a]! - panelIds[b]! ||
          ys[a]! - ys[b]! ||
          xs[a]! - xs[b]! ||
          batchIds[a]! - batchIds[b]! ||
          primitiveIds[a]! - primitiveIds[b]!,
      ),
    );

  const buildTraversalRank = (order: Uint32Array): Uint32Array => {
    const rank = new Uint32Array(n);
    for (let i = 0; i < n; i++) rank[order[i]!] = i;
    return rank;
  };

  // Up/down reuses `traversal` (already sorted panel → y → x → …).
  // Non-finite primary coords sort after finite so lower_bound stays valid.
  const buildOrderByX = (): Uint32Array =>
    Uint32Array.from({ length: n }, (_, id) => id).toSorted((a, b) => {
      const panelDelta = panelIds[a]! - panelIds[b]!;
      if (panelDelta !== 0) return panelDelta;
      const xa = xs[a]!;
      const xb = xs[b]!;
      const aFinite = Number.isFinite(xa);
      const bFinite = Number.isFinite(xb);
      if (aFinite && bFinite) {
        const d = xa - xb;
        if (d !== 0) return d;
      } else if (aFinite !== bFinite) return aFinite ? -1 : 1;
      return a - b;
    });

  const orders: CandidateOrders = {
    traversal: () => (traversal ??= buildTraversal()),
    traversalRank: () => (traversalRank ??= buildTraversalRank(orders.traversal())),
    orderByX: () => (orderByX ??= buildOrderByX()),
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
