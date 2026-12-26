/**
 * Size-classed AABB trees for extended (non-point) mark geometry.
 *
 * Classes bucket by ceil(log2(max half-extent)) so one giant AABB cannot
 * expand every query to O(E). Filled paths register one entry per subpath
 * representative (#1342). Every class tree is built lazily on first query.
 */
import { AUTO_MODE_CODE } from "./candidate-auto-mode.js";
import type { HitGeometry } from "./candidate-hit-geometry.js";
import type { FilledSpanIndex } from "./candidate-store-filled-spans.js";
import type { CandidateTable } from "./candidate-store-indexes.js";
import { StaticQuadtree } from "./dom/quadtree.js";

/** Far-plane strip bounds: StaticQuadtree prunes on the finite axis only. */
const STRIP = 1e30;

type ExtendedClass = {
  readonly eis: readonly number[];
  readonly maxHalfW: number;
  readonly maxHalfH: number;
  readonly spatial: StaticQuadtree;
};

function lazy<T>(make: () => T): () => T {
  let made: { readonly value: T } | undefined;
  return () => (made ??= { value: make() }).value;
}

/**
 * Owns extended-geometry bounding boxes and lazy size-classed AABB quadtrees:
 * all extended marks, filled-path subpaths, snapping filled subpaths, and
 * marks eligible for exact containment in auto mode.
 */
export class ExtendedAabbIndex {
  readonly #table: CandidateTable;
  readonly #filled: FilledSpanIndex;
  readonly #extendedIds: readonly number[];
  readonly #extMinX: Float64Array;
  readonly #extMinY: Float64Array;
  readonly #extMaxX: Float64Array;
  readonly #extMaxY: Float64Array;
  readonly #extendedClasses: () => ExtendedClass[];
  readonly #filledClasses: () => ExtendedClass[];
  readonly #snappingFilledClasses: () => ExtendedClass[];
  readonly #autoHitClasses: () => ExtendedClass[];

  constructor(table: CandidateTable, hit: HitGeometry, filled: FilledSpanIndex) {
    this.#table = table;
    this.#filled = filled;
    const hasExtendedBatch = table.scene.batches.some((batch) => batch.kind !== "points");
    if (!hasExtendedBatch || table.n === 0) {
      this.#extendedIds = [];
      this.#extMinX = new Float64Array(0);
      this.#extMinY = new Float64Array(0);
      this.#extMaxX = new Float64Array(0);
      this.#extMaxY = new Float64Array(0);
      const empty = lazy(() => [] as ExtendedClass[]);
      this.#extendedClasses = empty;
      this.#filledClasses = empty;
      this.#snappingFilledClasses = empty;
      this.#autoHitClasses = empty;
      return;
    }

    const extendedIds: number[] = [];
    const extMinXBuild: number[] = [];
    const extMinYBuild: number[] = [];
    const extMaxXBuild: number[] = [];
    const extMaxYBuild: number[] = [];
    const pathAabbCache = new Map<string, readonly [number, number, number, number]>();

    let lastBatchIndex = -1;
    let lastIsPoints = false;
    for (let id = 0; id < table.n; id++) {
      const batchIndex = table.batchIds[id]!;
      if (batchIndex !== lastBatchIndex) {
        lastBatchIndex = batchIndex;
        lastIsPoints = table.scene.batches[batchIndex]!.kind === "points";
      }
      if (lastIsPoints) continue;
      if (filled.isFilled(id) && !filled.isSpanRepresentative(id)) continue;
      extendedIds.push(id);
      const [minX, minY, maxX, maxY] = hit.aabb(id, pathAabbCache);
      extMinXBuild.push(minX);
      extMinYBuild.push(minY);
      extMaxXBuild.push(maxX);
      extMaxYBuild.push(maxY);
    }
    pathAabbCache.clear();

    this.#extendedIds = extendedIds;
    this.#extMinX = Float64Array.from(extMinXBuild);
    this.#extMinY = Float64Array.from(extMinYBuild);
    this.#extMaxX = Float64Array.from(extMaxXBuild);
    this.#extMaxY = Float64Array.from(extMaxYBuild);

    this.#extendedClasses = lazy(() => this.#buildSizeClasses(() => true));
    // Filled-path reps only — strip shortlists must not pull tall bars/segments.
    this.#filledClasses = lazy(() =>
      this.#buildSizeClasses((ei) => this.#filled.isFilled(this.#extendedIds[ei]!)),
    );
    // Filled subpaths that auto mode can match away from the pointer (built lazily).
    this.#snappingFilledClasses = lazy(() =>
      this.#buildSizeClasses((ei) => {
        const rep = this.#extendedIds[ei]!;
        return this.#filled.isFilled(rep) && this.#filled.spanHasSnapMode(rep);
      }),
    );
    this.#autoHitClasses = this.#extendedIds.every((id) => this.#canHitInAuto(id))
      ? this.#extendedClasses
      : lazy(() => this.#buildSizeClasses((ei) => this.#canHitInAuto(this.#extendedIds[ei]!)));
  }

  /** Add extended ids whose AABB intersects the axis-aligned query box. */
  addIntersecting(
    loX: number,
    loY: number,
    hiX: number,
    hiY: number,
    into: Set<number> | number[],
  ): void {
    this.#addFromClasses(this.#extendedClasses(), loX, loY, hiX, hiY, into);
  }

  /** Add filled-subpath representative ids whose AABB intersects the query box. */
  addFilledIntersecting(
    loX: number,
    loY: number,
    hiX: number,
    hiY: number,
    into: Set<number> | number[],
  ): void {
    this.#addFromClasses(this.#filledClasses(), loX, loY, hiX, hiY, into);
  }

  /** Add extended ids eligible for auto-mode containment hit under the query box. */
  addAutoHitIntersecting(
    loX: number,
    loY: number,
    hiX: number,
    hiY: number,
    into: Set<number> | number[],
  ): void {
    this.#addFromClasses(this.#autoHitClasses(), loX, loY, hiX, hiY, into);
  }

  /** Add filled-subpath reps crossing a strip centered at `at` along `screenAxis`. */
  addAxisStrip(
    screenAxis: "x" | "y",
    at: number,
    reach: number,
    snappingOnly: boolean,
    into: Set<number> | number[],
  ): void {
    const classes = snappingOnly ? this.#snappingFilledClasses() : this.#filledClasses();
    if (screenAxis === "x") {
      this.#addFromClasses(classes, at - reach, -STRIP, at + reach, STRIP, into);
    } else {
      this.#addFromClasses(classes, -STRIP, at - reach, STRIP, at + reach, into);
    }
  }

  #canHitInAuto(id: number): boolean {
    return this.#filled.isFilled(id)
      ? this.#filled.spanIncludesExact(id)
      : this.#table.autoModes[id] === AUTO_MODE_CODE.exact;
  }

  #buildSizeClasses(eisFilter: (ei: number) => boolean): ExtendedClass[] {
    const extN = this.#extendedIds.length;
    const classBuckets = new Map<number, number[]>();
    for (let ei = 0; ei < extN; ei++) {
      if (!eisFilter(ei)) continue;
      const halfW = (this.#extMaxX[ei]! - this.#extMinX[ei]!) / 2;
      const halfH = (this.#extMaxY[ei]! - this.#extMinY[ei]!) / 2;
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
        const halfW = (this.#extMaxX[ei]! - this.#extMinX[ei]!) / 2;
        const halfH = (this.#extMaxY[ei]! - this.#extMinY[ei]!) / 2;
        cxs[j] = (this.#extMinX[ei]! + this.#extMaxX[ei]!) / 2;
        cys[j] = (this.#extMinY[ei]! + this.#extMaxY[ei]!) / 2;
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
  }

  #addFromClasses(
    classes: readonly ExtendedClass[],
    loX: number,
    loY: number,
    hiX: number,
    hiY: number,
    into: Set<number> | number[],
  ): void {
    for (const cls of classes) {
      // Intersecting AABBs have centers inside the query expanded by this class's half-extents.
      for (const j of cls.spatial.queryRect(
        loX - cls.maxHalfW,
        loY - cls.maxHalfH,
        hiX + cls.maxHalfW,
        hiY + cls.maxHalfH,
      )) {
        const ei = cls.eis[j]!;
        if (
          this.#extMaxX[ei]! < loX ||
          this.#extMinX[ei]! > hiX ||
          this.#extMaxY[ei]! < loY ||
          this.#extMinY[ei]! > hiY
        ) {
          continue;
        }
        const id = this.#extendedIds[ei]!;
        if (Array.isArray(into)) into.push(id);
        else into.add(id);
      }
    }
  }
}
