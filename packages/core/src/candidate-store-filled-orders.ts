/**
 * Vertices of long filled spans (ribbons, areas, shapes) in sorted order, so that
 * a nearest search examines only the vertices near the pointer.
 */

import { AUTO_MODE_CODE, type CandidateStoreIndexes } from "./candidate-store-indexes.js";
import type { CandidateInspectMode } from "./candidate-store-types.js";

/**
 * All ids of a filled span, sorted along the screen axis that the mode searches.
 * Null when the span has no such order and the search must scan it.
 */
export type FilledSpanOrder = (
  repId: number,
  mode: CandidateInspectMode,
) => readonly number[] | null;

/** The first search along an axis builds the orders of that axis. */
export function createFilledSpanOrder(
  indexes: CandidateStoreIndexes,
  filledSpanStart: Int32Array,
  filledSpanEnd: Int32Array,
  longFilledSpans: readonly number[],
): FilledSpanOrder {
  const { flip, xs, ys, orders: sorted, autoModes } = indexes;

  /** `ids` are sorted along `axis`. A span with a vertex that is not finite gets no order. */
  const orderSpans = (ids: Uint32Array, axis: Float32Array): Map<number, number[]> => {
    const orders = new Map(longFilledSpans.map((rep): [number, number[]] => [rep, []]));
    if (orders.size === 0) return orders;
    for (const id of ids) {
      const rep = filledSpanStart[id]!;
      if (rep < 0) continue;
      const order = orders.get(rep);
      if (order === undefined) continue;
      if (
        !Number.isFinite(xs[id]! + ys[id]!) ||
        (order.length > 0 && axis[id]! < axis[order.at(-1)!]!)
      )
        orders.delete(rep);
      else order.push(id);
    }
    return orders;
  };

  // Auto mode searches along x, so each vertex of the span must match along x.
  const autoAlongX = new Set(
    longFilledSpans.filter((rep) =>
      autoModes.subarray(rep, filledSpanEnd[rep]).every((mode) => mode === AUTO_MODE_CODE.x),
    ),
  );
  let alongX: Map<number, number[]> | null = null;
  let alongY: Map<number, number[]> | null = null;
  return (repId, mode) => {
    if (mode === "exact" || (mode === "auto" && !autoAlongX.has(repId))) return null;
    const orders =
      (mode === "y") === flip
        ? (alongX ??= orderSpans(sorted.orderByX(), xs))
        : (alongY ??= orderSpans(sorted.traversal(), ys));
    return orders.get(repId) ?? null;
  };
}
