/**
 * The distance along one axis to the closest mark. It bounds a search, so a pointer in
 * a gap of the data, or many marks at one position, do not make it examine every mark.
 * Filled shapes do not count: `candidate-store-filled-orders.ts` searches their vertices.
 */
import type { CandidateStoreIndexes } from "./candidate-store-indexes.js";

/** Infinity when no mark of the panel (of any panel, without an id) can match along the axis. */
export type ClosestAlongAxis = (px: number, py: number, panelId?: string) => number;

/** The first search in a panel sorts the positions of its marks. */
export function createClosestAlongAxis(
  indexes: CandidateStoreIndexes,
  mode: "x" | "y",
  matches: (id: number) => boolean,
): ClosestAlongAxis {
  const { scene, n, flip, xs, ys, panelIds } = indexes;
  const vertical = (mode === "y") !== flip;
  const axis = vertical ? ys : xs;
  const sortedByPanel = new Map<string | undefined, Float32Array>();

  const sortPanel = (panelId: string | undefined): Float32Array => {
    const positions: number[] = [];
    for (let id = 0; id < n; id++) {
      if (!matches(id)) continue;
      if (panelId !== undefined && scene.panels[panelIds[id]!]!.id !== panelId) continue;
      if (Number.isFinite(xs[id]! + ys[id]!)) positions.push(axis[id]!);
    }
    return Float32Array.from(positions).toSorted();
  };

  return (px, py, panelId) => {
    let sorted = sortedByPanel.get(panelId);
    if (sorted === undefined) sortedByPanel.set(panelId, (sorted = sortPanel(panelId)));
    const p = vertical ? py : px;
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (sorted[mid]! < p) lo = mid + 1;
      else hi = mid;
    }
    return Math.min(
      lo === 0 ? Infinity : p - sorted[lo - 1]!,
      lo === sorted.length ? Infinity : sorted[lo]! - p,
    );
  };
}
