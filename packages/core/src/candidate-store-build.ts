import { traverseCandidate } from "./candidate-geometry-nearest.js";
import { createHitGeometry } from "./candidate-hit-geometry.js";
import { resolveTopmostHit } from "./candidate-hit-resolve.js";
import { ExtendedAabbIndex } from "./candidate-store-extended-aabb.js";
import { FilledSpanIndex } from "./candidate-store-filled-spans.js";
import { buildCandidateTable } from "./candidate-store-indexes.js";
import { findNearest } from "./candidate-store-nearest.js";
import { PointSpatialIndex } from "./candidate-store-point-spatial.js";
import type {
  CandidateStore,
  CandidateStoreOptions,
  LineageColumn,
} from "./candidate-store-types.js";
import type { Scene } from "./scene.js";

/** Shared empty anchors returned by disposed / uninitialized stores. */
export const EMPTY_FLOAT32 = new Float32Array(0);
export const EMPTY_UINT32 = new Uint32Array(0);

/**
 * Assembled candidate store: compact identity table + lazy geometry indexes.
 * Construction phases:
 * - candidate-auto-mode.ts — zero-dependency leaf auto-mode code table
 * - candidate-store-index-build.ts — single-pass typed-array column population
 * - candidate-store-indexes.ts — CandidateTable, lazy orders, group buckets
 * - candidate-store-filled-spans.ts — FilledSpanIndex (spans, orders, hit/nearest/rect)
 * - candidate-store-extended-aabb.ts — ExtendedAabbIndex (lazy size-classed AABB trees)
 * - candidate-store-point-spatial.ts — PointSpatialIndex (quadtrees, axis lookup, radius policy)
 * - candidate-hit-geometry.ts — one ops table per mark kind; probe handles
 * - candidate-hit-resolve.ts — topmost-hit + tie-break policy
 */
export function assembleCandidateStore(
  scene: Scene,
  options: CandidateStoreOptions = {},
): CandidateStore & LineageColumn {
  const table = buildCandidateTable(scene, options);
  const { epoch, n, panelIds, xs, ys, orders } = table;
  const hit = createHitGeometry(table);
  let spatialIndexes: {
    readonly filled: FilledSpanIndex;
    readonly points: PointSpatialIndex;
    readonly extended: ExtendedAabbIndex;
  } | null = null;
  // Key resolution reads the marks of each new model; only pointer and brush queries need the trees.
  const spatial = () => {
    if (spatialIndexes === null) {
      const filled = new FilledSpanIndex(table);
      const points = new PointSpatialIndex(table, filled);
      const extended = new ExtendedAabbIndex(table, hit, filled);
      spatialIndexes = { filled, points, extended };
    }
    return spatialIndexes;
  };

  return {
    epoch,
    size: n,
    x: xs,
    y: ys,
    candidate: (id) => table.fact(id),
    lineagesOf: (ids) => ids.map((id) => table.lineages[id]!),
    hitTest(px, py) {
      const { filled, points, extended } = spatial();
      return resolveTopmostHit(table, hit, points, filled, extended, px, py);
    },
    nearest(px, py, search) {
      const { filled, points, extended } = spatial();
      return findNearest(table, hit, filled, points, extended, options.barLayers, px, py, search);
    },
    group: table.group,
    traverse(startId, direction = "next", step) {
      return traverseCandidate(startId, direction, step, n, orders, panelIds, xs, ys);
    },
    cycle(seedId, step = 1) {
      if (!Number.isInteger(seedId) || seedId < 0 || seedId >= n) return null;
      const { coincidentStack, coincidentAt } = orders.coincidence();
      const stack = coincidentStack[seedId];
      // No multi-member stack → singleton; step is a no-op.
      if (stack === undefined) return seedId;
      const at = coincidentAt[seedId]!;
      const next = (((at + step) % stack.length) + stack.length) % stack.length;
      // Non-finite / non-integral step yields a non-element index; fall back to seed.
      return stack[next] ?? seedId;
    },
    queryRect(x0, y0, x1, y1, panelId) {
      const loX = Math.min(x0, x1);
      const hiX = Math.max(x0, x1);
      const loY = Math.min(y0, y1);
      const hiY = Math.max(y0, y1);
      if (n === 0) return EMPTY_UINT32;
      const { filled, points, extended } = spatial();
      // Point anchors: exact rect membership via the tree. Extended geometry
      // (rects/segments/paths) can intersect far from the anchor — always refine.
      const pointHits: number[] = [];
      points.addPointsIn(loX, loY, hiX, hiY, pointHits);
      const hits =
        panelId === undefined
          ? pointHits
          : pointHits.filter((id) => table.panelAt(id).id === panelId);
      const extendedHits: number[] = [];
      extended.addIntersecting(loX, loY, hiX, hiY, extendedHits);
      const probe = hit.probeRect(loX, loY, hiX, hiY);
      for (const id of extendedHits) {
        if (panelId !== undefined && table.panelAt(id).id !== panelId) continue;
        filled.expandRect(id, probe, hits);
      }
      const rank = orders.traversalRank();
      const ranks = new Uint32Array(hits.length);
      for (let i = 0; i < hits.length; i++) ranks[i] = rank[hits[i]!]!;
      if (ranks.length * 16 < n) ranks.sort();
      else {
        // A brush can hold all candidates: one pass over the ranks is then faster than a sort.
        const isHit = new Uint8Array(n);
        for (const at of ranks) isHit[at] = 1;
        let count = 0;
        for (let at = 0; at < n; at++) if (isHit[at] === 1) ranks[count++] = at;
      }
      const traversal = orders.traversal();
      for (let i = 0; i < ranks.length; i++) ranks[i] = traversal[ranks[i]!]!;
      return ranks;
    },
    dispose() {},
  };
}
