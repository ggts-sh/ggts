/**
 * Vertices of long filled spans (ribbons, areas, ridges) in sorted order, so that
 * a nearest search examines only the vertices near the pointer.
 */

import { AUTO_MODE_CODE, type CandidateStoreIndexes } from "./candidate-store-indexes.js";

type FilledSpanOrders = ReadonlyMap<number, readonly number[]>;

/** Semantic x orders, and semantic y orders that the first call builds. Keys are span representatives. */
export function createFilledSpanOrders(
  indexes: CandidateStoreIndexes,
  filledSpanStart: Int32Array,
  longFilledSpans: readonly number[],
): { filledXOrders: FilledSpanOrders; filledYOrders: () => FilledSpanOrders } {
  // `orderByX` is sorted by screen x and `traversal` by screen y.
  const { flip, xs, ys, orderByX, traversal, xTokenIds, yTokenIds, autoModes } = indexes;

  /** Order each long span along one axis. A span with an ineligible id gets no order. */
  const orderSpans = (
    ids: Uint32Array,
    axis: Float32Array,
    eligible: (id: number) => boolean,
  ): FilledSpanOrders => {
    const orders = new Map(longFilledSpans.map((rep): [number, number[]] => [rep, []]));
    if (orders.size === 0) return orders;
    for (const id of ids) {
      const rep = filledSpanStart[id]!;
      if (rep < 0) continue;
      const order = orders.get(rep);
      if (order === undefined) continue;
      if (
        !eligible(id) ||
        !Number.isFinite(xs[id]! + ys[id]!) ||
        (order.length > 0 && axis[id]! < axis[order.at(-1)!]!)
      )
        orders.delete(rep);
      else order.push(id);
    }
    return orders;
  };

  let yOrders: FilledSpanOrders | null = null;
  return {
    filledXOrders: orderSpans(
      flip ? traversal : orderByX,
      flip ? ys : xs,
      (id) => xTokenIds[id] !== -1 && autoModes[id] === AUTO_MODE_CODE.x,
    ),
    filledYOrders: () =>
      (yOrders ??= orderSpans(
        flip ? orderByX : traversal,
        flip ? xs : ys,
        (id) => yTokenIds[id] !== -1,
      )),
  };
}
