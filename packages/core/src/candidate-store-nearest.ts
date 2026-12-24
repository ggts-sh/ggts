import type { ClosestAlongAxis } from "./candidate-store-along-axis.js";
import { lowerBoundOrth } from "./candidate-geometry-nearest.js";
import type { FilledSpanOrder } from "./candidate-store-filled-orders.js";
import { AUTO_MODES } from "./candidate-store-indexes.js";
import type { RadiusMode } from "./candidate-store-spatial-index.js";
import type {
  CandidateFacts,
  CandidateInspectMode,
  CandidateMatch,
  ResolvedCandidateInspectMode,
} from "./candidate-store-types.js";
import type { Scene } from "./scene.js";

type PointProbe = { distance(id: number): number | null };
type FilledSpanResult = {
  id: number;
  distance: number;
  orth: number;
  mode: ResolvedCandidateInspectMode;
};

type FilledSpanContext = {
  readonly flip: boolean;
  readonly autoModes: Uint8Array;
  readonly xTokenIds: Int32Array;
  readonly yTokenIds: Int32Array;
  readonly xs: Float32Array;
  readonly ys: Float32Array;
  readonly filledSpanStart: Int32Array;
  readonly filledSpanEnd: Int32Array;
  readonly probe: PointProbe;
};

function candidateMode(
  id: number,
  isAuto: boolean,
  explicitMode: ResolvedCandidateInspectMode,
  autoModes: Uint8Array,
): ResolvedCandidateInspectMode {
  return isAuto ? AUTO_MODES[autoModes[id]!]! : explicitMode;
}

function hasAxisToken(
  id: number,
  mode: ResolvedCandidateInspectMode,
  xTokenIds: Int32Array,
  yTokenIds: Int32Array,
): boolean {
  return (mode !== "x" || xTokenIds[id] !== -1) && (mode !== "y" || yTokenIds[id] !== -1);
}

function snapDistance(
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

function scanFilledExact(
  start: number,
  end: number,
  ctx: FilledSpanContext,
  px: number,
  py: number,
  isAuto: boolean,
  explicitMode: ResolvedCandidateInspectMode,
): FilledSpanResult | null {
  if (!isAuto && explicitMode !== "exact") return null;
  if (ctx.probe.distance(start) === null) return null;
  let bestId = -1;
  let bestDistance = Infinity;
  for (let id = end - 1; id >= start; id--) {
    if (candidateMode(id, isAuto, explicitMode, ctx.autoModes) !== "exact") continue;
    const distance = Math.hypot(ctx.xs[id]! - px, ctx.ys[id]! - py);
    if (distance < bestDistance) {
      bestId = id;
      bestDistance = distance;
    }
  }
  return bestId < 0 ? null : { id: bestId, distance: bestDistance, orth: 0, mode: "exact" };
}

function scanFilledSnap(
  start: number,
  end: number,
  ctx: FilledSpanContext,
  px: number,
  py: number,
  isAuto: boolean,
  explicitMode: ResolvedCandidateInspectMode,
  maxDistance: number,
  order?: readonly number[],
  unboundedAutoX = false,
): FilledSpanResult | null {
  let best: FilledSpanResult | null = null;
  for (let at = end - 1; at >= start; at--) {
    const id = order?.[at] ?? at;
    const mode = candidateMode(id, isAuto, explicitMode, ctx.autoModes);
    if (mode === "exact" || !hasAxisToken(id, mode, ctx.xTokenIds, ctx.yTokenIds)) continue;
    const limit = unboundedAutoX && mode !== "x" ? Math.min(24, maxDistance) : maxDistance;
    const measured = snapDistance(id, mode, ctx.flip, px, py, ctx.xs, ctx.ys, limit);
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

function bestFilledInSpan(
  repId: number,
  isAuto: boolean,
  explicitMode: ResolvedCandidateInspectMode,
  px: number,
  py: number,
  maxDistance: number,
  ctx: NearestContext,
  unboundedAutoX = false,
): FilledSpanResult | null {
  const start = ctx.filledSpanStart[repId]!;
  const end = ctx.filledSpanEnd[repId]!;
  if (start < 0 || end <= start) return null;
  if (Number.isFinite(px) && Number.isFinite(py)) {
    const order = ctx.query.filledOrder?.(repId, isAuto ? "auto" : explicitMode) ?? null;
    if (order !== null)
      return bestInFilledOrder(
        order,
        isAuto ? "x" : explicitMode,
        px,
        py,
        maxDistance,
        ctx,
        unboundedAutoX,
      );
  }
  return (
    scanFilledExact(start, end, ctx, px, py, isAuto, explicitMode) ??
    scanFilledSnap(
      start,
      end,
      ctx,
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

/** The same result as `scanFilledSnap` over the whole span, from the vertices near the pointer. */
function bestInFilledOrder(
  order: readonly number[],
  mode: ResolvedCandidateInspectMode,
  px: number,
  py: number,
  maxDistance: number,
  ctx: FilledSpanContext,
  unboundedAutoX = false,
): FilledSpanResult | null {
  const vertical = (mode === "y") !== ctx.flip;
  const axis = vertical ? ctx.ys : ctx.xs;
  const p = vertical ? py : px;
  if (mode === "xy") {
    // A vertex inside the radius is also inside it along one axis. The extra
    // pixel keeps a vertex that rounding could put just outside.
    const from = lowerBoundOrth(order, axis, 0, order.length, p - maxDistance - 1);
    const to = lowerBoundOrth(order, axis, from, order.length, p + maxDistance + 1);
    return scanFilledSnap(from, to, ctx, px, py, false, mode, maxDistance, order, unboundedAutoX);
  }
  const gap = (at: number) => Math.abs(axis[order[at]!]! - p);
  const matches = (at: number) => hasAxisToken(order[at]!, mode, ctx.xTokenIds, ctx.yTokenIds);
  // The closest vertex with a value, on each side of the pointer.
  let last = lowerBoundOrth(order, axis, 0, order.length, p);
  let first = last - 1;
  while (last < order.length && !matches(last)) last++;
  while (first >= 0 && !matches(first)) first--;
  const distance = Math.min(
    first < 0 ? Infinity : gap(first),
    last === order.length ? Infinity : gap(last),
  );
  if (distance > maxDistance) return null;
  // More vertices can have the same distance, on both sides.
  while (first >= 0 && gap(first) <= distance) first--;
  while (last < order.length && gap(last) <= distance) last++;
  return scanFilledSnap(
    first + 1,
    last,
    ctx,
    px,
    py,
    false,
    mode,
    maxDistance,
    order,
    unboundedAutoX,
  );
}

type NearestContext = FilledSpanContext & {
  readonly panelIds: Uint32Array;
  readonly scene: Scene;
  readonly query: {
    shortlistNearest(
      px: number,
      py: number,
      mode: RadiusMode,
      maxDistance: number,
      unboundedAutoX?: boolean,
    ): number[];
    firstNearestRadius(mode: RadiusMode, maxDistance: number): number;
    anchorsAround(
      px: number,
      py: number,
      mode: "x" | "y",
      reach: number,
      orthReach: number,
    ): number[];
    filledAcross(px: number, py: number, mode: "x" | "y", reach: number): number[];
    readonly closestAlong: Readonly<Record<"x" | "y" | "auto", ClosestAlongAxis>>;
    addExtendedIntersecting(
      loX: number,
      loY: number,
      hiX: number,
      hiY: number,
      into: number[],
    ): void;
    filledOrder?: FilledSpanOrder;
  };
  readonly indexesFact: (id: number) => CandidateFacts | null;
  readonly isFilledPath: Uint8Array;
  readonly batchIds: Uint32Array;
  /** Layers of bars and columns, whose hit areas fill the panel. */
  readonly barLayers: ReadonlySet<number> | undefined;
  readonly aabb: (id: number) => readonly [number, number, number, number];
};

function resolveNearestCandidate(
  ctx: NearestContext,
  id: number,
  px: number,
  py: number,
  isAuto: boolean,
  mode: ResolvedCandidateInspectMode,
  maxDistance: number,
  unboundedAutoX: boolean,
): FilledSpanResult | null {
  const candidateModeValue = candidateMode(id, isAuto, mode, ctx.autoModes);
  const distanceLimit = unboundedAutoX
    ? candidateModeValue === "x"
      ? maxDistance
      : Math.min(24, maxDistance)
    : maxDistance;
  if (ctx.isFilledPath[id] === 1) {
    if (ctx.filledSpanStart[id] !== id) return null;
    return bestFilledInSpan(id, isAuto, mode, px, py, maxDistance, ctx, unboundedAutoX);
  }
  if (!hasAxisToken(id, candidateModeValue, ctx.xTokenIds, ctx.yTokenIds)) return null;
  if (candidateModeValue === "exact") {
    const distance = ctx.probe.distance(id);
    return distance === null ? null : { id, distance, orth: 0, mode: candidateModeValue };
  }
  const measured = snapDistance(
    id,
    candidateModeValue,
    ctx.flip,
    px,
    py,
    ctx.xs,
    ctx.ys,
    distanceLimit,
  );
  return measured === null ? null : { id, ...measured, mode: candidateModeValue };
}

type NearestSearch = {
  readonly mode: CandidateInspectMode;
  readonly maxDistance: number;
  readonly panelId?: string;
};

function bestOnShortlist(
  ctx: NearestContext,
  px: number,
  py: number,
  search: NearestSearch,
  ids: readonly number[],
  unboundedAutoX = false,
  known: FilledSpanResult | null = null,
): FilledSpanResult | null {
  const isAuto = search.mode === "auto";
  const mode: ResolvedCandidateInspectMode = search.mode === "auto" ? "exact" : search.mode;
  let best = known;
  let bestGeometric = false;
  for (const id of ids) {
    if (search.panelId !== undefined && ctx.scene.panels[ctx.panelIds[id]!]!.id !== search.panelId)
      continue;
    // A mark that snaps farther than the best one cannot win.
    const limit = best === null ? search.maxDistance : Math.min(best.distance, search.maxDistance);
    const candidate = resolveNearestCandidate(ctx, id, px, py, isAuto, mode, limit, unboundedAutoX);
    if (candidate === null) continue;
    const geometric = isAuto && candidate.mode === "exact";
    if (!geometric && bestGeometric) continue;
    if (
      best === null ||
      geometric !== bestGeometric ||
      candidate.distance < best.distance ||
      (candidate.distance === best.distance &&
        (candidate.orth < best.orth || (candidate.orth === best.orth && candidate.id > best.id)))
    ) {
      best = candidate;
      bestGeometric = geometric;
    }
  }
  return best;
}

/**
 * The closest mark along one axis. Many marks can share the closest position, for example
 * the points of one category. A box that grows on the other axis finds the winner of them.
 */
function closestOnAxis(
  ctx: NearestContext,
  px: number,
  py: number,
  search: NearestSearch,
  mode: "x" | "y",
): FilledSpanResult | null {
  const closest = ctx.query.closestAlong[mode](px, py, search.panelId);
  const limited = { ...search, maxDistance: Math.min(search.maxDistance, closest) };
  let best: FilledSpanResult | null = null;
  // The extra pixels keep a mark that rounding could put just outside.
  for (let orth = 1; closest <= search.maxDistance && orth < 1e30; orth *= 4) {
    const ids = ctx.query.anchorsAround(px, py, mode, closest + 1, orth + 1);
    best = bestOnShortlist(ctx, px, py, limited, ids);
    if (best !== null && best.orth <= orth) break;
  }
  const filled = ctx.query.filledAcross(px, py, mode, limited.maxDistance);
  return bestOnShortlist(ctx, px, py, limited, filled, false, best);
}

/**
 * Search a narrow radius first and widen it in steps. A candidate outside the radius is
 * farther than the radius, so a closer match ends the search. Exact hits are in every
 * shortlist. A radius that rounds to 0 cannot grow by a factor.
 */
function closestInRadius(
  ctx: NearestContext,
  px: number,
  py: number,
  search: NearestSearch,
  mode: RadiusMode,
): FilledSpanResult | null {
  const reach = search.maxDistance;
  const extent = ctx.scene.width + ctx.scene.height;
  let radius = ctx.query.firstNearestRadius(mode, reach);
  for (;;) {
    const ids = ctx.query.shortlistNearest(px, py, mode, radius);
    const best = bestOnShortlist(ctx, px, py, search, ids);
    const closest =
      best !== null && ((mode === "auto" && best.mode === "exact") || best.distance < radius);
    if (closest || !(radius < reach)) return best;
    radius = radius < extent ? Math.min(radius * 4 || reach, reach) : reach;
  }
}

/** Distance from a coordinate to an interval; 0 inside it. */
function gapTo(value: number, start: number, end: number): number {
  return Math.max(start - value, value - end, 0);
}

/**
 * Of these candidates, the bar with the smallest gap along the category axis,
 * then along the value axis. At equal gaps the longer bar wins, so a zero-length
 * stack segment does not hide the visible segment that it touches.
 */
function closestBar(
  ctx: NearestContext,
  ids: readonly number[],
  px: number,
  py: number,
  mode: "exact" | "x",
): FilledSpanResult | null {
  let best: FilledSpanResult | null = null;
  let bestLength = 0;
  for (const id of ids) {
    const batch = ctx.scene.batches[ctx.batchIds[id]!]!;
    if (batch.kind !== "rects" || ctx.barLayers?.has(batch.layerIndex) !== true) continue;
    if (!hasAxisToken(id, mode, ctx.xTokenIds, ctx.yTokenIds)) continue;
    const [x0, y0, x1, y1] = ctx.aabb(id);
    const gapX = gapTo(px, x0, x1);
    const gapY = gapTo(py, y0, y1);
    const [distance, orth, length] = ctx.flip ? [gapY, gapX, x1 - x0] : [gapX, gapY, y1 - y0];
    const order =
      best === null ? -1 : distance - best.distance || orth - best.orth || bestLength - length;
    if (order > 0) continue;
    best = { id, distance, orth, mode };
    bestLength = length;
  }
  return best;
}

/** The panel under the pointer, or the panel with this id if it is under the pointer. */
function panelAt(ctx: NearestContext, px: number, py: number, panelId: string | undefined) {
  return ctx.scene.panels.find(
    ({ id, x, y, width, height }) =>
      (panelId === undefined || id === panelId) &&
      gapTo(px, x, x + width) === 0 &&
      gapTo(py, y, y + height) === 0,
  );
}

/**
 * The bar whose hit area contains the pointer. The search box covers the panel
 * along the value axis and grows along the category axis until it meets a bar.
 * It never leaves the panel, so a bar outside a zoomed domain has no hit area.
 */
function nearestBar(
  ctx: NearestContext,
  px: number,
  py: number,
  search: NearestSearch,
): FilledSpanResult | null {
  if (ctx.barLayers === undefined || ctx.barLayers.size === 0) return null;
  if (search.mode === "y" || search.mode === "xy") return null;
  const panel = panelAt(ctx, px, py, search.panelId);
  if (panel === undefined) return null;
  const { x, y, width, height } = panel;
  const span = ctx.flip ? height : width;
  let best: FilledSpanResult | null = null;
  for (let reach = 1; best === null && reach < span * 4; reach *= 4) {
    // The 1px margin keeps zero-length bars that float rounding puts just past the baseline.
    const [reachX, reachY] = ctx.flip ? [width + 1, reach] : [reach, height + 1];
    const [marginX, marginY] = ctx.flip ? [1, 0] : [0, 1];
    const ids: number[] = [];
    ctx.query.addExtendedIntersecting(
      Math.max(x - marginX, px - reachX),
      Math.max(y - marginY, py - reachY),
      Math.min(x + width + marginX, px + reachX),
      Math.min(y + height + marginY, py + reachY),
      ids,
    );
    best = closestBar(ctx, ids, px, py, search.mode === "x" ? "x" : "exact");
  }
  return best;
}

export function findNearest(
  ctx: NearestContext,
  px: number,
  py: number,
  search: NearestSearch,
): CandidateMatch | null {
  const { mode, maxDistance } = search;
  if (mode === "auto" && Number.isNaN(maxDistance)) return null;
  const unboundedAutoX = mode === "auto" && maxDistance === -Infinity;
  const boundedSearch = unboundedAutoX ? { ...search, maxDistance: 24 } : search;
  let best =
    mode === "x" || mode === "y"
      ? closestOnAxis(ctx, px, py, search, mode)
      : closestInRadius(ctx, px, py, boundedSearch, mode);
  best ??= nearestBar(ctx, px, py, boundedSearch);
  if (best === null && unboundedAutoX && panelAt(ctx, px, py, search.panelId) !== undefined) {
    // The extra pixel keeps a mark that rounding could put just outside.
    const closest = ctx.query.closestAlong.auto(px, py, search.panelId) + 1;
    const ids = ctx.query.shortlistNearest(px, py, mode, closest, true);
    best = bestOnShortlist(ctx, px, py, { ...search, maxDistance: Infinity }, ids, true);
  }
  if (best === null) return null;
  const found = ctx.indexesFact(best.id);
  return found === null ? null : { ...found, distance: best.distance, mode: best.mode };
}
