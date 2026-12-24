/**
 * Spatial shortlist indexes for an assembled candidate store: anchor quadtree,
 * per-batch point trees, size-classed extended AABB trees, and shortlist APIs.
 * Size-class layout stays closure-private.
 *
 * Filled paths (#1342): one extended AABB entry per subpath (not per vertex).
 * Filled candidates are omitted from the main anchor tree so strip shortlists
 * stay O(non-filled + subpaths) instead of O(all area vertices).
 */
import { StaticQuadtree } from "./dom/quadtree.js";
import { collectExtendedBuild } from "./candidate-store-extended-build.js";
import { createClosestAlongAxis, type ClosestAlongAxis } from "./candidate-store-along-axis.js";
import type { HitGeometry } from "./candidate-hit-geometry.js";
import type { CandidateInspectMode } from "./candidate-store-types.js";
import { createFilledSpanOrder, type FilledSpanOrder } from "./candidate-store-filled-orders.js";
import { AUTO_MODE_CODE, type CandidateStoreIndexes } from "./candidate-store-indexes.js";

/** `anchorsAround` and `filledAcross` serve the other two modes. */
export type RadiusMode = Exclude<CandidateInspectMode, "x" | "y">;

type PointBatchIndex = {
  readonly batchIndex: number;
  readonly ids: number[];
  readonly spatial: StaticQuadtree;
  /** max(batch.size, …batch.sizes) * 1.25 — query pad without hitTolerance. */
  readonly maxRadius: number;
};

/** A tree that only some searches read is built at its first use. */
function lazy<T>(make: () => T): () => T {
  let made: { readonly value: T } | undefined;
  return () => (made ??= { value: make() }).value;
}

export type SpatialIndex = {
  /** 1 when the candidate is a filled-path vertex (area / ribbon / band). */
  readonly isFilledPath: Uint8Array;
  /**
   * Inclusive-exclusive candidate id span of the filled subpath containing `id`.
   * `-1` when `isFilledPath[id] === 0`. All members of a subpath share the same span.
   */
  readonly filledSpanStart: Int32Array;
  readonly filledSpanEnd: Int32Array;
  readonly filledOrder: FilledSpanOrder;
  readonly maxPointReach: number;
  readonly pointBatchIndexes: readonly PointBatchIndex[];
  /** Add the points whose anchor lies in the box. */
  addPointsIn(loX: number, loY: number, hiX: number, hiY: number, into: number[]): void;
  addExtendedIntersecting(
    loX: number,
    loY: number,
    hiX: number,
    hiY: number,
    into: Set<number> | number[],
  ): void;
  shortlistNearest(
    px: number,
    py: number,
    mode: RadiusMode,
    maxDistance: number,
    unboundedAutoX?: boolean,
  ): number[];
  firstNearestRadius(mode: RadiusMode, maxDistance: number): number;
  /** Anchors with a value on the axis, near the pointer on both axes. */
  anchorsAround(
    px: number,
    py: number,
    mode: "x" | "y",
    reach: number,
    orthReach: number,
  ): number[];
  /** Filled shapes that reach the strip around the pointer. */
  filledAcross(px: number, py: number, mode: "x" | "y", reach: number): number[];
  /** `auto` counts the marks that auto mode matches along x. */
  readonly closestAlong: Readonly<Record<"x" | "y" | "auto", ClosestAlongAxis>>;
};

function classifySpatialCandidates(
  scene: CandidateStoreIndexes["scene"],
  n: number,
  hitTolerance: number,
  batchIds: Uint32Array,
  primitiveIds: Uint32Array,
  spatialXs: Float64Array,
  spatialYs: Float64Array,
  isPoint: Uint8Array,
  isFilledPath: Uint8Array,
): { pointIdsByBatch: Map<number, number[]>; maxPointReach: number } {
  const pointIdsByBatch = new Map<number, number[]>();
  let maxPointReach = 0;
  for (let id = 0; id < n; id++) {
    const batch = scene.batches[batchIds[id]!]!;
    if (batch.kind === "points") {
      isPoint[id] = 1;
      const primitive = primitiveIds[id]!;
      maxPointReach = Math.max(
        maxPointReach,
        (batch.sizes?.[primitive] ?? batch.size) * 1.25 + hitTolerance,
      );
      const ids = pointIdsByBatch.get(batchIds[id]!);
      if (ids === undefined) pointIdsByBatch.set(batchIds[id]!, [id]);
      else ids.push(id);
      continue;
    }
    if (batch.kind === "paths" && batch.fills !== undefined) {
      isFilledPath[id] = 1;
      spatialXs[id] = Number.NaN;
      spatialYs[id] = Number.NaN;
    }
  }
  return { pointIdsByBatch, maxPointReach };
}

/** Build shortlist indexes and shortlist helpers for an eager store. */
export function buildSpatialIndex(indexes: CandidateStoreIndexes, hit: HitGeometry): SpatialIndex {
  const { scene, n, hitTolerance, flip, batchIds, primitiveIds, xs, ys, autoModes } = indexes;
  const { hasX, hasY } = indexes;

  // Spatial index over plot-px anchors (reuse StaticQuadtree). Point-like
  // candidates shortlist via the tree; rects/segments/paths/glyphs use
  // size-classed AABB-center trees so hit regions far from anchors still
  // shortlist without force-adding every extended id. Classes bucket by
  // log2(max half-extent) so one giant AABB cannot expand every query to O(E).
  // Filled path vertices use NaN so StaticQuadtree skips them (#1342).
  const spatialXs = Float64Array.from(xs);
  const spatialYs = Float64Array.from(ys);
  const isPoint = new Uint8Array(n);
  const isFilledPath = new Uint8Array(n);
  const filledSpanStart = new Int32Array(n);
  const filledSpanEnd = new Int32Array(n);
  filledSpanStart.fill(-1);
  filledSpanEnd.fill(-1);
  const { pointIdsByBatch, maxPointReach } = classifySpatialCandidates(
    scene,
    n,
    hitTolerance,
    batchIds,
    primitiveIds,
    spatialXs,
    spatialYs,
    isPoint,
    isFilledPath,
  );
  const longFilledSpans: number[] = [];
  const {
    extendedIds,
    extMinX: extMinXBuild,
    extMinY: extMinYBuild,
    extMaxX: extMaxXBuild,
    extMaxY: extMaxYBuild,
  } = collectExtendedBuild(
    scene,
    n,
    batchIds,
    primitiveIds,
    isPoint,
    isFilledPath,
    hit,
    filledSpanStart,
    filledSpanEnd,
    longFilledSpans,
  );
  const spatial = lazy(() => new StaticQuadtree(spatialXs, spatialYs));

  // Pointer hit testing preserves reverse paint order and per-batch point
  // radius without expanding every query by the largest point in the scene.
  // This mirrors paint batches while remaining private to CandidateStore.
  // maxRadius is fixed at build so hitTest never O(P)-scans batch.sizes (#978).
  const pointBatchIndexes = [...pointIdsByBatch.entries()].map(([batchIndex, ids]) => {
    // When one points batch covers every candidate, its tree is coordinate-
    // identical to the main anchor tree (ids[j] === j, no filled-path NaN
    // stripping possible) — reuse it instead of building a second O(n) tree
    // over the same points.
    let batchSpatial: StaticQuadtree;
    if (ids.length === n) batchSpatial = spatial();
    else {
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
    return {
      batchIndex,
      ids,
      spatial: batchSpatial,
      maxRadius,
    };
  });
  pointIdsByBatch.clear();

  const extN = extendedIds.length;
  const extMinX = Float64Array.from(extMinXBuild);
  const extMinY = Float64Array.from(extMinYBuild);
  const extMaxX = Float64Array.from(extMaxXBuild);
  const extMaxY = Float64Array.from(extMaxYBuild);
  extMinXBuild.length = 0;
  extMinYBuild.length = 0;
  extMaxXBuild.length = 0;
  extMaxYBuild.length = 0;

  // Size-class trees: class key = ceil(log2(max half-extent)).
  type ExtendedClass = {
    readonly eis: readonly number[];
    readonly maxHalfW: number;
    readonly maxHalfH: number;
    readonly spatial: StaticQuadtree;
  };
  const buildSizeClasses = (eisFilter: (ei: number) => boolean): ExtendedClass[] => {
    const classBuckets = new Map<number, number[]>();
    for (let ei = 0; ei < extN; ei++) {
      if (!eisFilter(ei)) continue;
      const halfW = (extMaxX[ei]! - extMinX[ei]!) / 2;
      const halfH = (extMaxY[ei]! - extMinY[ei]!) / 2;
      const m = Math.max(halfW, halfH, 1e-9);
      const key = Math.min(31, Math.ceil(Math.log2(m)));
      const bucket = classBuckets.get(key);
      if (bucket === undefined) classBuckets.set(key, [ei]);
      else bucket.push(ei);
    }
    const classes: ExtendedClass[] = [];
    for (const eis of classBuckets.values()) {
      const cxs = new Float64Array(eis.length);
      const cys = new Float64Array(eis.length);
      let maxHalfW = 0;
      let maxHalfH = 0;
      for (let j = 0; j < eis.length; j++) {
        const ei = eis[j]!;
        const halfW = (extMaxX[ei]! - extMinX[ei]!) / 2;
        const halfH = (extMaxY[ei]! - extMinY[ei]!) / 2;
        cxs[j] = (extMinX[ei]! + extMaxX[ei]!) / 2;
        cys[j] = (extMinY[ei]! + extMaxY[ei]!) / 2;
        if (halfW > maxHalfW) maxHalfW = halfW;
        if (halfH > maxHalfH) maxHalfH = halfH;
      }
      classes.push({
        eis,
        maxHalfW,
        maxHalfH,
        spatial: new StaticQuadtree(cxs, cys),
      });
    }
    return classes;
  };
  const extendedClasses = lazy(() => buildSizeClasses(() => true));
  // Filled-path reps only — strip shortlists for axis modes must not pull every
  // bar/segment whose tall AABB crosses an infinite strip (Devin #1342 review).
  const filledClasses = lazy(() => buildSizeClasses((ei) => isFilledPath[extendedIds[ei]!] === 1));
  // Filled subpaths that auto mode can match away from the pointer. The others
  // (map shapes, violins) match only when they contain it.
  const snappingFilledClasses = buildSizeClasses((ei) => {
    const rep = extendedIds[ei]!;
    return (
      isFilledPath[rep] === 1 &&
      autoModes.subarray(rep, filledSpanEnd[rep]).some((mode) => mode !== AUTO_MODE_CODE.exact)
    );
  });
  // Marks that auto mode matches by containment. The others match by the distance
  // to their anchor, so a box around the pointer does not make them a candidate.
  const canHitInAuto = (id: number) =>
    isFilledPath[id] === 1
      ? autoModes.subarray(id, filledSpanEnd[id]).includes(AUTO_MODE_CODE.exact)
      : autoModes[id] === AUTO_MODE_CODE.exact;
  const autoHitClasses = extendedIds.every((id) => canHitInAuto(id))
    ? extendedClasses
    : lazy(() => buildSizeClasses((ei) => canHitInAuto(extendedIds[ei]!)));
  const filledOrder = createFilledSpanOrder(
    indexes,
    filledSpanStart,
    filledSpanEnd,
    longFilledSpans,
  );

  const addFromClasses = (
    classes: readonly ExtendedClass[],
    loX: number,
    loY: number,
    hiX: number,
    hiY: number,
    into: Set<number> | number[],
  ): void => {
    for (const cls of classes) {
      // Intersecting AABBs have centers inside query expanded by *this class's*
      // half-extents — not the global max (avoids one giant bar scanning all E).
      for (const j of cls.spatial.queryRect(
        loX - cls.maxHalfW,
        loY - cls.maxHalfH,
        hiX + cls.maxHalfW,
        hiY + cls.maxHalfH,
      )) {
        const ei = cls.eis[j]!;
        if (extMaxX[ei]! < loX || extMinX[ei]! > hiX || extMaxY[ei]! < loY || extMinY[ei]! > hiY)
          continue;
        const id = extendedIds[ei]!;
        if (Array.isArray(into)) into.push(id);
        else into.add(id);
      }
    }
  };

  /** Add extended ids whose AABB intersects the axis-aligned query box. */
  const addExtendedIntersecting = (
    loX: number,
    loY: number,
    hiX: number,
    hiY: number,
    into: Set<number> | number[],
  ): void => {
    addFromClasses(extendedClasses(), loX, loY, hiX, hiY, into);
  };

  const addPointsIn: SpatialIndex["addPointsIn"] = (loX, loY, hiX, hiY, into) => {
    for (const { ids, spatial: points } of pointBatchIndexes)
      for (const localId of points.queryRect(loX, loY, hiX, hiY)) into.push(ids[localId]!);
  };

  // Far-plane strip bounds: StaticQuadtree prunes on the finite axis only.
  const STRIP = 1e30;

  // Only the anchors that a search can match. A chart whose anchors all match,
  // such as a line chart on x, reuses `spatial`.
  const anchorTree = (matches: (id: number) => boolean): StaticQuadtree | null => {
    let matched = false;
    let masked = false;
    const snapXs = spatialXs.map((x, id) => {
      if (Number.isNaN(x)) return x;
      if (matches(id)) {
        matched = true;
        return x;
      }
      masked = true;
      return Number.NaN;
    });
    if (!matched) return null;
    return masked ? new StaticQuadtree(snapXs, spatialYs) : spatial();
  };
  // In auto mode a candidate matches away from the pointer only in its own mode.
  const autoX = anchorTree((id) => autoModes[id] === AUTO_MODE_CODE.x);
  const autoY = anchorTree((id) => autoModes[id] === AUTO_MODE_CODE.y);
  const autoBox = anchorTree((id) => autoModes[id] === AUTO_MODE_CODE.xy);
  // An axis mode matches only anchors with a value on that axis. Built on first use.
  const axisTrees = new Map<"x" | "y", StaticQuadtree | null>();
  const axisTree = (mode: "x" | "y"): StaticQuadtree | null => {
    const hasValue = mode === "x" ? hasX : hasY;
    let tree = axisTrees.get(mode);
    if (tree === undefined) axisTrees.set(mode, (tree = anchorTree((id) => hasValue[id] === 1)));
    return tree;
  };

  const isAnchor = (id: number) => isFilledPath[id] === 0;
  const anchorCount = isFilledPath.reduce((count, filled) => count - filled, n);

  /**
   * Radius of the first nearest pass, which holds about the same number of
   * anchors at any chart size. `maxDistance` means one full pass, for searches
   * where a narrow pass cannot help: exact-only anchors match at any radius, and
   * a chart of filled areas alone has no anchors to skip.
   */
  const firstNearestRadius = (mode: RadiusMode, maxDistance: number): number => {
    if (mode === "exact" || (mode === "auto" && !(autoX ?? autoY ?? autoBox))) return maxDistance;
    if (anchorCount <= 4096) return maxDistance;
    // From the default distance, because a distance as large as the chart holds every mark.
    let radius = Math.min(maxDistance, 24);
    for (let count = anchorCount; count > 4096; count /= 4) radius /= 4;
    return radius;
  };

  const anchorsAround: SpatialIndex["anchorsAround"] = (px, py, mode, reach, orthReach) => {
    const [dx, dy] = (mode === "x") === flip ? [orthReach, reach] : [reach, orthReach];
    return axisTree(mode)?.queryRect(px - dx, py - dy, px + dx, py + dy) ?? [];
  };
  const filledAcross: SpatialIndex["filledAcross"] = (px, py, mode, reach) => {
    const ids: number[] = [];
    if ((mode === "x") === flip)
      addFromClasses(filledClasses(), -STRIP, py - reach, STRIP, py + reach, ids);
    else addFromClasses(filledClasses(), px - reach, -STRIP, px + reach, STRIP, ids);
    return ids;
  };

  /**
   * Shortlist candidate ids for a nearest query that is not along one axis, in no order.
   * An id can occur twice.
   */
  const shortlistNearest = (
    px: number,
    py: number,
    mode: RadiusMode,
    maxDistance: number,
    unboundedAutoX = false,
  ): number[] => {
    const consider: number[] = [];
    const addRect = (
      tree: StaticQuadtree | null,
      x0: number,
      y0: number,
      x1: number,
      y1: number,
    ) => {
      if (tree === null) return;
      for (const id of tree.queryRect(x0, y0, x1, y1)) consider.push(id);
    };
    // Dominant-axis distance is along semantic x (screen y when coord_flip).
    // Axis token maps stay for group(); nearest uses spatial strips.
    // Filled path verts are not in spatial (#1342) — filled-only strip AABBs.
    const addXStrip = (
      tree: StaticQuadtree | null,
      filled: readonly ExtendedClass[],
      reach = maxDistance,
    ) => {
      addRect(tree, px - reach, -STRIP, px + reach, STRIP);
      addFromClasses(filled, px - reach, -STRIP, px + reach, STRIP, consider);
    };
    const addYStrip = (
      tree: StaticQuadtree | null,
      filled: readonly ExtendedClass[],
      reach = maxDistance,
    ) => {
      addRect(tree, -STRIP, py - reach, STRIP, py + reach);
      addFromClasses(filled, -STRIP, py - reach, STRIP, py + reach, consider);
    };
    const [x0, y0] = [px - maxDistance, py - maxDistance];
    const [x1, y1] = [px + maxDistance, py + maxDistance];
    if (mode === "xy") {
      // Distance is to the anchor, so a bar or line whose box crosses the radius
      // cannot match unless `spatial` finds it. Filled anchors are not in there.
      addRect(spatial(), x0, y0, x1, y1);
      addFromClasses(filledClasses(), x0, y0, x1, y1, consider);
    } else {
      // exact / auto: point anchors within hit reach + extended geometry whose
      // AABB holds the probe (rects/segments/paths can sit far from anchors).
      // Filled path verts are NaN-skipped in spatial; reps arrive via extended.
      const r = maxPointReach;
      addPointsIn(px - r, py - r, px + r, py + r, consider);
      const hitClasses = mode === "auto" ? autoHitClasses() : extendedClasses();
      addFromClasses(hitClasses, px, py, px, py, consider);
      // Marks that auto mode can match away from the pointer.
      if (mode === "auto") {
        const limitedReach = unboundedAutoX ? 24 : maxDistance;
        // Without an anchor to find in the panel, only the filled shapes remain.
        const alongX = unboundedAutoX && maxDistance === Infinity ? null : autoX;
        addRect(
          autoBox,
          px - limitedReach,
          py - limitedReach,
          px + limitedReach,
          py + limitedReach,
        );
        addXStrip(flip ? autoY : alongX, snappingFilledClasses, flip ? limitedReach : maxDistance);
        addYStrip(flip ? alongX : autoY, snappingFilledClasses, flip ? maxDistance : limitedReach);
      }
    }
    return consider;
  };

  return {
    isFilledPath,
    filledSpanStart,
    filledSpanEnd,
    filledOrder,
    maxPointReach,
    pointBatchIndexes,
    addPointsIn,
    addExtendedIntersecting,
    shortlistNearest,
    firstNearestRadius,
    anchorsAround,
    filledAcross,
    closestAlong: {
      x: createClosestAlongAxis(indexes, "x", (id) => isAnchor(id) && hasX[id] === 1),
      y: createClosestAlongAxis(indexes, "y", (id) => isAnchor(id) && hasY[id] === 1),
      auto: createClosestAlongAxis(
        indexes,
        "x",
        (id) => isAnchor(id) && autoModes[id] === AUTO_MODE_CODE.x && hasX[id] === 1,
      ),
    },
  };
}
