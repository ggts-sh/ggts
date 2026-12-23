import { pathRange } from "./candidate-geometry.js";
import type { HitGeometry } from "./candidate-hit-geometry.js";
import type { CandidateStoreIndexes } from "./candidate-store-indexes.js";

export type ExtendedBuild = {
  readonly extendedIds: number[];
  readonly extMinX: number[];
  readonly extMinY: number[];
  readonly extMaxX: number[];
  readonly extMaxY: number[];
};

/** Collect one AABB index entry per primitive, or one per filled subpath. */
export function collectExtendedBuild(
  scene: CandidateStoreIndexes["scene"],
  n: number,
  batchIds: Uint32Array,
  primitiveIds: Uint32Array,
  isPoint: Uint8Array,
  isFilledPath: Uint8Array,
  hit: HitGeometry,
  filledSpanStart: Int32Array,
  filledSpanEnd: Int32Array,
  longFilledSpans: number[],
): ExtendedBuild {
  const extendedIds: number[] = [];
  const extMinX: number[] = [];
  const extMinY: number[] = [];
  const extMaxX: number[] = [];
  const extMaxY: number[] = [];
  const pathAabbCache = new Map<string, readonly [number, number, number, number]>();
  for (let id = 0; id < n;) {
    if (isPoint[id] === 1) {
      id++;
      continue;
    }
    if (isFilledPath[id] === 1) {
      const batchIndex = batchIds[id]!;
      const batch = scene.batches[batchIndex]!;
      if (batch.kind !== "paths") {
        id++;
        continue;
      }
      const range = pathRange(batch, primitiveIds[id]!);
      const range0 = range?.[0] ?? -1;
      const range1 = range?.[1] ?? -1;
      const startId = id;
      id++;
      while (id < n && isFilledPath[id] === 1 && batchIds[id] === batchIndex) {
        const next = primitiveIds[id]!;
        if (next < range0 || next >= range1) break;
        id++;
      }
      const endId = id;
      if (endId - startId >= 32) longFilledSpans.push(startId);
      for (let j = startId; j < endId; j++) {
        filledSpanStart[j] = startId;
        filledSpanEnd[j] = endId;
      }
      extendedIds.push(startId);
      const [minX, minY, maxX, maxY] = hit.aabb(startId, pathAabbCache);
      extMinX.push(minX);
      extMinY.push(minY);
      extMaxX.push(maxX);
      extMaxY.push(maxY);
      continue;
    }
    extendedIds.push(id);
    const [minX, minY, maxX, maxY] = hit.aabb(id, pathAabbCache);
    extMinX.push(minX);
    extMinY.push(minY);
    extMaxX.push(maxX);
    extMaxY.push(maxY);
    id++;
  }
  pathAabbCache.clear();
  return { extendedIds, extMinX, extMinY, extMaxX, extMaxY };
}
