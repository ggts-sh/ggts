/**
 * Point and anchor spatial index: owns anchor/per-batch point quadtrees,
 * closest-along-axis lookup, and auto-x narrow-radius policy.
 *
 * Filled path vertices are masked to NaN so anchor quadtrees skip them (#1342).
 */
import { AUTO_MODE_CODE } from "./candidate-auto-mode.js";
import { pointHitDistance } from "./candidate-geometry.js";
import type { ExtendedAabbIndex } from "./candidate-store-extended-aabb.js";
import {
  snapDistance,
  type FilledSpanIndex,
  type QueryCoords,
} from "./candidate-store-filled-spans.js";
import type { CandidateTable } from "./candidate-store-indexes.js";
import type {
  CandidateInspectMode,
  ResolvedCandidateInspectMode,
} from "./candidate-store-types.js";
import { StaticQuadtree } from "./dom/quadtree.js";

/** `anchorsAround` and axis strips serve the remaining two modes. */
export type RadiusMode = Exclude<CandidateInspectMode, "x" | "y">;

type PointBatchIndex = {
  readonly batchIndex: number;
  readonly ids: number[];
  readonly spatial: StaticQuadtree;
  /** max(batch.size, …batch.sizes) * 1.25 — query pad without hitTolerance. */
  readonly maxRadius: number;
};

export type PointTopmostHit = {
  candidateId: number;
  batchIndex: number;
  primitive: number;
  distance: number;
};

/** Far-plane strip bounds: StaticQuadtree prunes on the finite axis only. */
const STRIP = 1e30;

function lazy<T>(make: () => T): () => T {
  let made: { readonly value: T } | undefined;
  return () => (made ??= { value: make() }).value;
}

function addRect(
  tree: StaticQuadtree | null,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  into: number[],
): void {
  if (tree === null) return;
  for (const id of tree.queryRect(x0, y0, x1, y1)) into.push(id);
}

/** Infinity when no mark of the panel (or any panel) can match along the axis. */
type ClosestAlongAxis = (px: number, py: number, panelId?: string) => number;

function createClosestAlongAxis(
  table: CandidateTable,
  mode: "x" | "y",
  matches: (id: number) => boolean,
): ClosestAlongAxis {
  const { scene, n, flip, xs, ys, panelIds } = table;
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

/**
 * Owns anchor and per-batch point quadtrees, closest-along-axis sorted lookup,
 * auto-x radius policy, and query-time anchor distance evaluation.
 */
export class PointSpatialIndex {
  readonly maxPointReach: number;
  readonly #table: CandidateTable;
  readonly #evalXs: Float32Array;
  readonly #evalYs: Float32Array;
  readonly #spatialXs: Float64Array;
  readonly #spatialYs: Float64Array;
  readonly #spatial: () => StaticQuadtree;
  readonly #pointBatchIndexes: readonly PointBatchIndex[];
  readonly #autoX: StaticQuadtree | null;
  readonly #autoY: StaticQuadtree | null;
  readonly #autoBox: StaticQuadtree | null;
  readonly #axisTrees = new Map<"x" | "y", StaticQuadtree | null>();
  readonly #anchorCount: number;
  readonly #closestAlong: Readonly<Record<"x" | "y" | "auto", ClosestAlongAxis>>;

  constructor(table: CandidateTable, filled: FilledSpanIndex, evalCoords?: QueryCoords) {
    this.#table = table;
    this.#evalXs = evalCoords?.xs ?? table.xs;
    this.#evalYs = evalCoords?.ys ?? table.ys;
    const { scene, n, hitTolerance, batchIds, primitiveIds, xs, ys, autoModes, hasX, hasY } = table;

    const spatialXs = Float64Array.from(xs);
    const spatialYs = Float64Array.from(ys);
    const pointIdsByBatch = new Map<number, number[]>();
    let maxPointReach = 0;

    let lastBatchIndex = -1;
    let lastIsPoints = false;
    for (let id = 0; id < n; id++) {
      const batchIndex = batchIds[id]!;
      if (batchIndex !== lastBatchIndex) {
        lastBatchIndex = batchIndex;
        lastIsPoints = scene.batches[batchIndex]!.kind === "points";
      }
      if (lastIsPoints) {
        const batch = scene.batches[batchIndex]!;
        if (batch.kind === "points") {
          const primitive = primitiveIds[id]!;
          maxPointReach = Math.max(
            maxPointReach,
            (batch.sizes?.[primitive] ?? batch.size) * 1.25 + hitTolerance,
          );
        }
        const ids = pointIdsByBatch.get(batchIndex);
        if (ids === undefined) pointIdsByBatch.set(batchIndex, [id]);
        else ids.push(id);
        continue;
      }
      if (filled.isFilled(id)) {
        spatialXs[id] = Number.NaN;
        spatialYs[id] = Number.NaN;
      }
    }

    this.#spatialXs = spatialXs;
    this.#spatialYs = spatialYs;
    this.#spatial = lazy(() => new StaticQuadtree(this.#spatialXs, this.#spatialYs));
    this.maxPointReach = maxPointReach;
    this.#pointBatchIndexes = this.#buildPointBatches(pointIdsByBatch);
    pointIdsByBatch.clear();

    this.#autoX = this.#anchorTree((id) => autoModes[id] === AUTO_MODE_CODE.x);
    this.#autoY = this.#anchorTree((id) => autoModes[id] === AUTO_MODE_CODE.y);
    this.#autoBox = this.#anchorTree((id) => autoModes[id] === AUTO_MODE_CODE.xy);
    this.#anchorCount = n - filled.filledCount;
    const isAnchor = (id: number) => !filled.isFilled(id);
    this.#closestAlong = {
      x: createClosestAlongAxis(table, "x", (id) => isAnchor(id) && hasX[id] === 1),
      y: createClosestAlongAxis(table, "y", (id) => isAnchor(id) && hasY[id] === 1),
      auto: createClosestAlongAxis(
        table,
        "x",
        (id) => isAnchor(id) && autoModes[id] === AUTO_MODE_CODE.x && hasX[id] === 1,
      ),
    };
  }

  /** Add points whose anchor lies inside the box. */
  addPointsIn(loX: number, loY: number, hiX: number, hiY: number, into: number[]): void {
    for (const { ids, spatial } of this.#pointBatchIndexes) {
      for (const localId of spatial.queryRect(loX, loY, hiX, hiY)) into.push(ids[localId]!);
    }
  }

  /** Topmost point hit at (px, py) honoring reverse paint order and panel clip. */
  topmostHit(px: number, py: number): PointTopmostHit | null {
    const { scene, hitTolerance, primitiveIds, xs, ys } = this.#table;
    for (let index = this.#pointBatchIndexes.length - 1; index >= 0; index--) {
      const entry = this.#pointBatchIndexes[index]!;
      const batch = scene.batches[entry.batchIndex]!;
      if (
        batch.kind !== "points" ||
        this.#table.outsidePanel(scene.panels[batch.panelIndex], px, py)
      )
        continue;
      const pad = entry.maxRadius + hitTolerance;
      const localIds = entry.spatial
        .queryRect(px - pad, py - pad, px + pad, py + pad)
        .toSorted((a, b) => b - a);
      for (const localId of localIds) {
        const candidateId = entry.ids[localId]!;
        const distance = pointHitDistance(
          batch,
          primitiveIds[candidateId]!,
          xs[candidateId]! - px,
          ys[candidateId]! - py,
          hitTolerance,
        );
        if (distance !== null) {
          return {
            candidateId,
            batchIndex: entry.batchIndex,
            primitive: primitiveIds[candidateId]!,
            distance,
          };
        }
      }
    }
    return null;
  }

  /** Anchors with a value on `mode`, near the pointer on both axes. */
  anchorsAround(
    px: number,
    py: number,
    mode: "x" | "y",
    reach: number,
    orthReach: number,
  ): number[] {
    const [dx, dy] = (mode === "x") === this.#table.flip ? [orthReach, reach] : [reach, orthReach];
    return this.#axisTree(mode)?.queryRect(px - dx, py - dy, px + dx, py + dy) ?? [];
  }

  /** Distance along the axis to the closest matching anchor in the panel. */
  closestAlong(mode: "x" | "y" | "auto", px: number, py: number, panelId?: string): number {
    return this.#closestAlong[mode](px, py, panelId);
  }

  /**
   * Radius of the first nearest pass, keeping roughly constant anchor count at
   * any chart size. Returns `maxDistance` when a single pass suffices.
   */
  firstNearestRadius(mode: RadiusMode, maxDistance: number): number {
    if (mode === "exact" || (mode === "auto" && !(this.#autoX ?? this.#autoY ?? this.#autoBox))) {
      return maxDistance;
    }
    if (this.#anchorCount <= 4096) return maxDistance;
    let radius = Math.min(maxDistance, 24);
    for (let count = this.#anchorCount; count > 4096; count /= 4) radius /= 4;
    return radius;
  }

  /**
   * Shortlist candidate ids for a non-axis nearest query, in no order.
   * An id can occur twice.
   */
  shortlistNearest(
    px: number,
    py: number,
    mode: RadiusMode,
    maxDistance: number,
    extended: ExtendedAabbIndex,
    unboundedAutoX = false,
  ): number[] {
    const consider: number[] = [];
    if (mode === "xy") {
      const [x0, y0] = [px - maxDistance, py - maxDistance];
      const [x1, y1] = [px + maxDistance, py + maxDistance];
      addRect(this.#spatial(), x0, y0, x1, y1, consider);
      extended.addFilledIntersecting(x0, y0, x1, y1, consider);
      return consider;
    }
    const r = this.maxPointReach;
    this.addPointsIn(px - r, py - r, px + r, py + r, consider);
    if (mode === "auto") {
      extended.addAutoHitIntersecting(px, py, px, py, consider);
      this.#addAutoSnapShortlist(px, py, maxDistance, unboundedAutoX, extended, consider);
    } else {
      extended.addIntersecting(px, py, px, py, consider);
    }
    return consider;
  }

  /** Measure snap distance for a non-filled anchor using query-time coordinates. */
  measureSnap(
    id: number,
    mode: ResolvedCandidateInspectMode,
    px: number,
    py: number,
    maxDistance: number,
  ): { distance: number; orth: number } | null {
    return snapDistance(
      id,
      mode,
      this.#table.flip,
      px,
      py,
      this.#evalXs,
      this.#evalYs,
      maxDistance,
    );
  }

  #addAutoSnapShortlist(
    px: number,
    py: number,
    maxDistance: number,
    unboundedAutoX: boolean,
    extended: ExtendedAabbIndex,
    consider: number[],
  ): void {
    const limitedReach = unboundedAutoX ? 24 : maxDistance;
    // Without an anchor to find in the panel, only filled shapes remain.
    const alongX = unboundedAutoX && maxDistance === Infinity ? null : this.#autoX;
    addRect(
      this.#autoBox,
      px - limitedReach,
      py - limitedReach,
      px + limitedReach,
      py + limitedReach,
      consider,
    );
    const flip = this.#table.flip;
    const xReach = flip ? limitedReach : maxDistance;
    const yReach = flip ? maxDistance : limitedReach;
    addRect(flip ? this.#autoY : alongX, px - xReach, -STRIP, px + xReach, STRIP, consider);
    extended.addAxisStrip("x", px, xReach, true, consider);
    addRect(flip ? alongX : this.#autoY, -STRIP, py - yReach, STRIP, py + yReach, consider);
    extended.addAxisStrip("y", py, yReach, true, consider);
  }

  #buildPointBatches(pointIdsByBatch: Map<number, number[]>): PointBatchIndex[] {
    const { scene, n, xs, ys } = this.#table;
    return [...pointIdsByBatch.entries()].map(([batchIndex, ids]) => {
      // Reuse the main anchor tree when one points batch covers every candidate.
      let batchSpatial: StaticQuadtree;
      if (ids.length === n) {
        batchSpatial = this.#spatial();
      } else {
        const pointXs = new Float64Array(ids.length);
        const pointYs = new Float64Array(ids.length);
        for (let i = 0; i < ids.length; i++) {
          pointXs[i] = xs[ids[i]!]!;
          pointYs[i] = ys[ids[i]!]!;
        }
        batchSpatial = new StaticQuadtree(pointXs, pointYs);
      }
      const batch = scene.batches[batchIndex]!;
      let maxRadius = 0;
      if (batch.kind === "points") {
        maxRadius = batch.size;
        if (batch.sizes !== undefined) {
          for (const radius of batch.sizes) maxRadius = Math.max(maxRadius, radius);
        }
        maxRadius *= 1.25;
      }
      return { batchIndex, ids, spatial: batchSpatial, maxRadius };
    });
  }

  #anchorTree(matches: (id: number) => boolean): StaticQuadtree | null {
    let matched = false;
    let masked = false;
    const snapXs = this.#spatialXs.map((x, id) => {
      if (Number.isNaN(x)) return x;
      if (matches(id)) {
        matched = true;
        return x;
      }
      masked = true;
      return Number.NaN;
    });
    if (!matched) return null;
    return masked ? new StaticQuadtree(snapXs, this.#spatialYs) : this.#spatial();
  }

  #axisTree(mode: "x" | "y"): StaticQuadtree | null {
    const hasValue = mode === "x" ? this.#table.hasX : this.#table.hasY;
    let tree = this.#axisTrees.get(mode);
    if (tree === undefined) {
      tree = this.#anchorTree((id) => hasValue[id] === 1);
      this.#axisTrees.set(mode, tree);
    }
    return tree;
  }
}
