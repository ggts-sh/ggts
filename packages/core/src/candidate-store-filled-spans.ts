/**
 * Filled-span index: owns filled-path span arrays, lazy long-span sorted orders,
 * and span hit/nearest/rect expansion.
 *
 * Filled subpaths (#1342) occupy contiguous candidate id spans; non-filled
 * candidates have no span and stay untouched.
 */
import { AUTO_MODE_CODE, AUTO_MODES } from "./candidate-auto-mode.js";
import { pathRange } from "./candidate-geometry.js";
import { lowerBoundOrth } from "./candidate-geometry-nearest.js";
import type { HitProbePoint, HitProbeRect } from "./candidate-hit-geometry.js";
import type { CandidateTable } from "./candidate-store-indexes.js";
import type {
  CandidateInspectMode,
  ResolvedCandidateInspectMode,
} from "./candidate-store-types.js";

const EMPTY_UINT8 = new Uint8Array(0);
const EMPTY_INT32 = new Int32Array(0);
const LONG_SPAN_THRESHOLD = 32;

export type SpanNearestResult = {
  id: number;
  distance: number;
  orth: number;
  mode: ResolvedCandidateInspectMode;
};

export type FilledSpanHit = {
  candidateId: number;
  primitive: number;
  anchorDistance: number;
  pathStart: number;
};

/**
 * Optional query-time coordinate arrays used by `nearest` evaluation (read-budget
 * Proxy assertions only; must wrap the same values as `table.xs` / `table.ys`).
 */
export type QueryCoords = {
  readonly xs: Float32Array;
  readonly ys: Float32Array;
};

function candidateMode(
  id: number,
  isAuto: boolean,
  explicitMode: ResolvedCandidateInspectMode,
  autoModes: Uint8Array,
): ResolvedCandidateInspectMode {
  return isAuto ? AUTO_MODES[autoModes[id]!]! : explicitMode;
}

export function hasAxisValue(
  id: number,
  mode: ResolvedCandidateInspectMode,
  hasX: Uint8Array,
  hasY: Uint8Array,
): boolean {
  return (mode !== "x" || hasX[id] === 1) && (mode !== "y" || hasY[id] === 1);
}

export function snapDistance(
  id: number,
  mode: ResolvedCandidateInspectMode,
  flip: boolean,
  px: number,
  py: number,
  xs: Float32Array,
  ys: Float32Array,
  maxDistance: number,
): { distance: number; orth: number } | null {
  const distance =
    mode === "x"
      ? Math.abs((flip ? ys[id] : xs[id])! - (flip ? py : px))
      : mode === "y"
        ? Math.abs((flip ? xs[id] : ys[id])! - (flip ? px : py))
        : Math.hypot(xs[id]! - px, ys[id]! - py);
  if (distance > maxDistance) return null;
  const orth =
    mode === "x"
      ? Math.abs((flip ? xs[id] : ys[id])! - (flip ? px : py))
      : mode === "y"
        ? Math.abs((flip ? ys[id] : xs[id])! - (flip ? py : px))
        : 0;
  // A vertex without an x or a y has no position, so it cannot match.
  return Number.isNaN(distance + orth) ? null : { distance, orth };
}

function markFilledFlags(table: CandidateTable): { isFilled: Uint8Array; filledCount: number } {
  const { scene, n, batchIds } = table;
  const isFilled = new Uint8Array(n);
  let filledCount = 0;
  let lastBatchIndex = -1;
  let lastIsFilledBatch = false;
  for (let id = 0; id < n; id++) {
    const batchIndex = batchIds[id]!;
    if (batchIndex !== lastBatchIndex) {
      lastBatchIndex = batchIndex;
      const batch = scene.batches[batchIndex]!;
      lastIsFilledBatch = batch.kind === "paths" && batch.fills !== undefined;
    }
    if (lastIsFilledBatch) {
      isFilled[id] = 1;
      filledCount++;
    }
  }
  return { isFilled, filledCount };
}

function collectFilledSpans(
  table: CandidateTable,
  isFilled: Uint8Array,
): { spanStart: Int32Array; spanEnd: Int32Array; longSpans: number[] } {
  const { scene, n, batchIds, primitiveIds } = table;
  const spanStart = new Int32Array(n).fill(-1);
  const spanEnd = new Int32Array(n).fill(-1);
  const longSpans: number[] = [];
  for (let id = 0; id < n;) {
    if (isFilled[id] !== 1) {
      id++;
      continue;
    }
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
    while (id < n && isFilled[id] === 1 && batchIds[id] === batchIndex) {
      const next = primitiveIds[id]!;
      if (next < range0 || next >= range1) break;
      id++;
    }
    const endId = id;
    if (endId - startId >= LONG_SPAN_THRESHOLD) longSpans.push(startId);
    for (let j = startId; j < endId; j++) {
      spanStart[j] = startId;
      spanEnd[j] = endId;
    }
  }
  return { spanStart, spanEnd, longSpans };
}

/**
 * Owns filled-path subpath spans, lazy sorted vertex orders for long spans, and
 * filled-span hit resolution, nearest search, and rect expansion.
 */
export class FilledSpanIndex {
  readonly #table: CandidateTable;
  readonly #evalXs: Float32Array;
  readonly #evalYs: Float32Array;
  readonly #hasFilled: boolean;
  readonly #isFilled: Uint8Array;
  readonly #spanStart: Int32Array;
  readonly #spanEnd: Int32Array;
  readonly #filledCount: number;
  readonly #longSpans: readonly number[];
  readonly #autoAlongX: ReadonlySet<number>;
  #alongX: Map<number, number[]> | null = null;
  #alongY: Map<number, number[]> | null = null;

  constructor(table: CandidateTable, evalCoords?: QueryCoords) {
    this.#table = table;
    this.#evalXs = evalCoords?.xs ?? table.xs;
    this.#evalYs = evalCoords?.ys ?? table.ys;
    const hasFilledBatch = table.scene.batches.some(
      (batch) => batch.kind === "paths" && batch.fills !== undefined,
    );
    const flags = hasFilledBatch && table.n > 0 ? markFilledFlags(table) : null;
    if (flags === null || flags.filledCount === 0) {
      this.#hasFilled = false;
      this.#isFilled = EMPTY_UINT8;
      this.#spanStart = EMPTY_INT32;
      this.#spanEnd = EMPTY_INT32;
      this.#filledCount = 0;
      this.#longSpans = [];
      this.#autoAlongX = new Set();
      return;
    }
    const { spanStart, spanEnd, longSpans } = collectFilledSpans(table, flags.isFilled);
    // Auto mode searches along x, so each vertex of the span must match along x.
    this.#autoAlongX = new Set(
      longSpans.filter((rep) =>
        table.autoModes.subarray(rep, spanEnd[rep]).every((mode) => mode === AUTO_MODE_CODE.x),
      ),
    );
    this.#hasFilled = true;
    this.#isFilled = flags.isFilled;
    this.#spanStart = spanStart;
    this.#spanEnd = spanEnd;
    this.#filledCount = flags.filledCount;
    this.#longSpans = longSpans;
  }

  get filledCount(): number {
    return this.#filledCount;
  }

  isFilled(id: number): boolean {
    return this.#hasFilled && this.#isFilled[id] === 1;
  }

  isSpanRepresentative(id: number): boolean {
    return this.#hasFilled && this.#spanStart[id] === id;
  }

  /** Whether any vertex of the span rooted at `repId` can match away from the pointer in auto mode. */
  spanHasSnapMode(repId: number): boolean {
    if (!this.isSpanRepresentative(repId)) return false;
    return this.#table.autoModes
      .subarray(repId, this.#spanEnd[repId]!)
      .some((mode) => mode !== AUTO_MODE_CODE.exact);
  }

  /** Whether any vertex of the span containing `id` matches by containment in auto mode. */
  spanIncludesExact(id: number): boolean {
    if (!this.#hasFilled) return false;
    const start = this.#spanStart[id]!;
    if (start < 0) return false;
    return this.#table.autoModes.subarray(start, this.#spanEnd[id]!).includes(AUTO_MODE_CODE.exact);
  }

  /** Resolve a topmost-hit candidate for a filled-path span, picking the closest anchor. */
  resolveHit(id: number, px: number, py: number, probe: HitProbePoint): FilledSpanHit | null {
    if (!this.#hasFilled) return null;
    const batch = this.#table.batchAt(id);
    if (batch.kind !== "paths" || batch.fills === undefined) return null;
    const spanStart = this.#spanStart[id]!;
    const spanEnd = this.#spanEnd[id]!;
    if (spanStart < 0 || spanEnd <= spanStart || probe.distance(id) === null) return null;
    const { xs, ys, primitiveIds } = this.#table;
    let candidateId = spanStart;
    let anchorDistance = Math.hypot(xs[spanStart]! - px, ys[spanStart]! - py);
    let primitive = primitiveIds[spanStart]!;
    for (let cid = spanStart + 1; cid < spanEnd; cid++) {
      const d = Math.hypot(xs[cid]! - px, ys[cid]! - py);
      const p = primitiveIds[cid]!;
      if (d < anchorDistance || (d === anchorDistance && p < primitive)) {
        candidateId = cid;
        anchorDistance = d;
        primitive = p;
      }
    }
    return {
      candidateId,
      primitive,
      anchorDistance,
      pathStart: pathRange(batch, primitiveIds[id]!)?.[0] ?? -1,
    };
  }

  /**
   * Expand a rect-shortlist hit: filled subpaths check per-vertex membership
   * rather than selecting the whole span from a rep-only graze; non-filled
   * candidates push only themselves when intersected.
   */
  expandRect(id: number, probe: HitProbeRect, into: number[]): void {
    if (!this.isFilled(id)) {
      if (probe.intersects(id)) into.push(id);
      return;
    }
    const start = this.#spanStart[id]!;
    const end = this.#spanEnd[id]!;
    for (let cid = start; cid < end; cid++) {
      if (probe.intersects(cid)) into.push(cid);
    }
  }

  /** Nearest matching vertex within the filled span rooted at `repId`. */
  nearestInSpan(
    repId: number,
    px: number,
    py: number,
    isAuto: boolean,
    explicitMode: ResolvedCandidateInspectMode,
    maxDistance: number,
    probe: HitProbePoint,
    unboundedAutoX = false,
  ): SpanNearestResult | null {
    if (!this.#hasFilled) return null;
    const start = this.#spanStart[repId]!;
    const end = this.#spanEnd[repId]!;
    if (start < 0 || end <= start) return null;
    if (Number.isFinite(px) && Number.isFinite(py)) {
      const order = this.#orderFor(repId, isAuto ? "auto" : explicitMode);
      if (order !== null) {
        return this.#bestInOrder(
          order,
          isAuto ? "x" : explicitMode,
          px,
          py,
          maxDistance,
          unboundedAutoX,
        );
      }
    }
    return (
      this.#scanExact(start, end, px, py, isAuto, explicitMode, probe) ??
      this.#scanSnap(
        start,
        end,
        px,
        py,
        isAuto,
        explicitMode,
        maxDistance,
        undefined,
        unboundedAutoX,
      )
    );
  }

  /** `ids` are sorted along `axis`. A span with a non-finite vertex gets no order. */
  #orderSpans(ids: Uint32Array, axis: Float32Array): Map<number, number[]> {
    const orders = new Map(this.#longSpans.map((rep): [number, number[]] => [rep, []]));
    if (orders.size === 0) return orders;
    const { xs, ys } = this.#table;
    for (const id of ids) {
      const rep = this.#spanStart[id]!;
      if (rep < 0) continue;
      const order = orders.get(rep);
      if (order === undefined) continue;
      if (
        !Number.isFinite(xs[id]! + ys[id]!) ||
        (order.length > 0 && axis[id]! < axis[order.at(-1)!]!)
      ) {
        orders.delete(rep);
      } else {
        order.push(id);
      }
    }
    return orders;
  }

  #orderFor(repId: number, mode: CandidateInspectMode): readonly number[] | null {
    if (mode === "exact" || (mode === "auto" && !this.#autoAlongX.has(repId))) return null;
    const { flip, orders: sorted, xs, ys } = this.#table;
    const orders =
      (mode === "y") === flip
        ? (this.#alongX ??= this.#orderSpans(sorted.orderByX(), xs))
        : (this.#alongY ??= this.#orderSpans(sorted.traversal(), ys));
    return orders.get(repId) ?? null;
  }

  #scanExact(
    start: number,
    end: number,
    px: number,
    py: number,
    isAuto: boolean,
    explicitMode: ResolvedCandidateInspectMode,
    probe: HitProbePoint,
  ): SpanNearestResult | null {
    if (!isAuto && explicitMode !== "exact") return null;
    if (probe.distance(start) === null) return null;
    const { autoModes } = this.#table;
    const xs = this.#evalXs;
    const ys = this.#evalYs;
    let bestId = -1;
    let bestDistance = Infinity;
    for (let id = end - 1; id >= start; id--) {
      if (candidateMode(id, isAuto, explicitMode, autoModes) !== "exact") continue;
      const distance = Math.hypot(xs[id]! - px, ys[id]! - py);
      if (distance < bestDistance) {
        bestId = id;
        bestDistance = distance;
      }
    }
    return bestId < 0 ? null : { id: bestId, distance: bestDistance, orth: 0, mode: "exact" };
  }

  #scanSnap(
    start: number,
    end: number,
    px: number,
    py: number,
    isAuto: boolean,
    explicitMode: ResolvedCandidateInspectMode,
    maxDistance: number,
    order: readonly number[] | undefined,
    unboundedAutoX: boolean,
  ): SpanNearestResult | null {
    const { autoModes, hasX, hasY, flip } = this.#table;
    const xs = this.#evalXs;
    const ys = this.#evalYs;
    let best: SpanNearestResult | null = null;
    for (let at = end - 1; at >= start; at--) {
      const id = order?.[at] ?? at;
      const mode = candidateMode(id, isAuto, explicitMode, autoModes);
      if (mode === "exact" || !hasAxisValue(id, mode, hasX, hasY)) continue;
      const limit = unboundedAutoX && mode !== "x" ? Math.min(24, maxDistance) : maxDistance;
      const measured = snapDistance(id, mode, flip, px, py, xs, ys, limit);
      if (measured === null) continue;
      if (
        best === null ||
        measured.distance < best.distance ||
        (measured.distance === best.distance &&
          (measured.orth < best.orth || (measured.orth === best.orth && id > best.id)))
      ) {
        best = { id, ...measured, mode };
      }
    }
    return best;
  }

  #bestInOrder(
    order: readonly number[],
    mode: ResolvedCandidateInspectMode,
    px: number,
    py: number,
    maxDistance: number,
    unboundedAutoX: boolean,
  ): SpanNearestResult | null {
    const { flip, hasX, hasY } = this.#table;
    const vertical = (mode === "y") !== flip;
    const axis = vertical ? this.#evalYs : this.#evalXs;
    const p = vertical ? py : px;
    if (mode === "xy") {
      // Extra pixel keeps a vertex that rounding could put just outside.
      const from = lowerBoundOrth(order, axis, 0, order.length, p - maxDistance - 1);
      const to = lowerBoundOrth(order, axis, from, order.length, p + maxDistance + 1);
      return this.#scanSnap(from, to, px, py, false, mode, maxDistance, order, unboundedAutoX);
    }
    const gap = (at: number) => Math.abs(axis[order[at]!]! - p);
    const matches = (at: number) => hasAxisValue(order[at]!, mode, hasX, hasY);
    let last = lowerBoundOrth(order, axis, 0, order.length, p);
    let first = last - 1;
    while (last < order.length && !matches(last)) last++;
    while (first >= 0 && !matches(first)) first--;
    const distance = Math.min(
      first < 0 ? Infinity : gap(first),
      last === order.length ? Infinity : gap(last),
    );
    if (distance > maxDistance) return null;
    while (first >= 0 && gap(first) <= distance) first--;
    while (last < order.length && gap(last) <= distance) last++;
    return this.#scanSnap(first + 1, last, px, py, false, mode, maxDistance, order, unboundedAutoX);
  }
}
