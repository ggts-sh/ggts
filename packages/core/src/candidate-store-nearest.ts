import { AUTO_MODES } from "./candidate-auto-mode.js";
import type { HitGeometry, HitProbePoint } from "./candidate-hit-geometry.js";
import type { ExtendedAabbIndex } from "./candidate-store-extended-aabb.js";
import {
  hasAxisValue,
  type FilledSpanIndex,
  type SpanNearestResult,
} from "./candidate-store-filled-spans.js";
import type { CandidateTable } from "./candidate-store-indexes.js";
import type { PointSpatialIndex, RadiusMode } from "./candidate-store-point-spatial.js";
import type {
  CandidateInspectMode,
  CandidateMatch,
  ResolvedCandidateInspectMode,
} from "./candidate-store-types.js";

type NearestSearch = {
  readonly mode: CandidateInspectMode;
  readonly maxDistance: number;
  readonly panelId?: string;
  readonly unboundedAutoX?: boolean;
};

/** Distance from a coordinate to an interval; 0 inside it. */
function gapTo(value: number, start: number, end: number): number {
  return Math.max(start - value, value - end, 0);
}

/** The panel under the pointer, or the panel with this id if it is under the pointer. */
function panelAt(table: CandidateTable, px: number, py: number, panelId: string | undefined) {
  return table.scene.panels.find(
    ({ id, x, y, width, height }) =>
      (panelId === undefined || id === panelId) &&
      gapTo(px, x, x + width) === 0 &&
      gapTo(py, y, y + height) === 0,
  );
}

function resolveCandidate(
  table: CandidateTable,
  filled: FilledSpanIndex,
  points: PointSpatialIndex,
  probe: HitProbePoint,
  id: number,
  px: number,
  py: number,
  isAuto: boolean,
  mode: ResolvedCandidateInspectMode,
  maxDistance: number,
  unboundedAutoX: boolean,
): SpanNearestResult | null {
  const modeValue: ResolvedCandidateInspectMode = isAuto ? AUTO_MODES[table.autoModes[id]!]! : mode;
  const distanceLimit = unboundedAutoX
    ? modeValue === "x"
      ? maxDistance
      : Math.min(24, maxDistance)
    : maxDistance;
  if (filled.isFilled(id)) {
    if (!filled.isSpanRepresentative(id)) return null;
    return filled.nearestInSpan(id, px, py, isAuto, mode, maxDistance, probe, unboundedAutoX);
  }
  if (!hasAxisValue(id, modeValue, table.hasX, table.hasY)) return null;
  if (modeValue === "exact") {
    const distance = probe.distance(id);
    return distance === null ? null : { id, distance, orth: 0, mode: modeValue };
  }
  const measured = points.measureSnap(id, modeValue, px, py, distanceLimit);
  return measured === null ? null : { id, ...measured, mode: modeValue };
}

function bestOnShortlist(
  table: CandidateTable,
  filled: FilledSpanIndex,
  points: PointSpatialIndex,
  probe: HitProbePoint,
  px: number,
  py: number,
  search: NearestSearch,
  ids: readonly number[],
  unboundedAutoX = false,
  known: SpanNearestResult | null = null,
): SpanNearestResult | null {
  const isAuto = search.mode === "auto";
  const mode: ResolvedCandidateInspectMode = isAuto ? "exact" : search.mode;
  let best = known;
  let bestGeometric = false;
  for (const id of ids) {
    if (search.panelId !== undefined && table.panelAt(id).id !== search.panelId) continue;
    // A mark that snaps farther than the best one cannot win.
    const limit = best === null ? search.maxDistance : Math.min(best.distance, search.maxDistance);
    const candidate = resolveCandidate(
      table,
      filled,
      points,
      probe,
      id,
      px,
      py,
      isAuto,
      mode,
      limit,
      unboundedAutoX,
    );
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

function closestOnAxis(
  table: CandidateTable,
  filled: FilledSpanIndex,
  points: PointSpatialIndex,
  extended: ExtendedAabbIndex,
  probe: HitProbePoint,
  px: number,
  py: number,
  search: NearestSearch,
  mode: "x" | "y",
): SpanNearestResult | null {
  const closest = points.closestAlong(mode, px, py, search.panelId);
  const limited = { ...search, maxDistance: Math.min(search.maxDistance, closest) };
  let best: SpanNearestResult | null = null;
  // Extra pixels keep a mark that rounding could put just outside.
  for (let orth = 1; closest <= search.maxDistance && orth < 1e30; orth *= 4) {
    const ids = points.anchorsAround(px, py, mode, closest + 1, orth + 1);
    best = bestOnShortlist(table, filled, points, probe, px, py, limited, ids);
    if (best !== null && best.orth <= orth) break;
  }
  const vertical = (mode === "x") === table.flip;
  const filledIds: number[] = [];
  extended.addAxisStrip(
    vertical ? "y" : "x",
    vertical ? py : px,
    limited.maxDistance,
    false,
    filledIds,
  );
  return bestOnShortlist(table, filled, points, probe, px, py, limited, filledIds, false, best);
}

function closestInRadius(
  table: CandidateTable,
  filled: FilledSpanIndex,
  points: PointSpatialIndex,
  extended: ExtendedAabbIndex,
  probe: HitProbePoint,
  px: number,
  py: number,
  search: NearestSearch,
  mode: RadiusMode,
): SpanNearestResult | null {
  const reach = search.maxDistance;
  const extent = table.scene.width + table.scene.height;
  let radius = points.firstNearestRadius(mode, reach);
  for (;;) {
    const ids = points.shortlistNearest(px, py, mode, radius, extended);
    const best = bestOnShortlist(table, filled, points, probe, px, py, search, ids);
    const closest =
      best !== null && ((mode === "auto" && best.mode === "exact") || best.distance < radius);
    if (closest || !(radius < reach)) return best;
    radius = radius < extent ? Math.min(radius * 4 || reach, reach) : reach;
  }
}

/**
 * Of these candidates, the bar with the smallest gap along the category axis,
 * then along the value axis. At equal gaps the longer bar wins.
 */
function closestBar(
  table: CandidateTable,
  hit: HitGeometry,
  barLayers: ReadonlySet<number>,
  ids: readonly number[],
  px: number,
  py: number,
  mode: "exact" | "x",
): SpanNearestResult | null {
  let best: SpanNearestResult | null = null;
  let bestLength = 0;
  for (const id of ids) {
    const batch = table.batchAt(id);
    if (batch.kind !== "rects" || !barLayers.has(batch.layerIndex)) continue;
    if (!hasAxisValue(id, mode, table.hasX, table.hasY)) continue;
    const [x0, y0, x1, y1] = hit.aabb(id);
    const gapX = gapTo(px, x0, x1);
    const gapY = gapTo(py, y0, y1);
    const [distance, orth, length] = table.flip ? [gapY, gapX, x1 - x0] : [gapX, gapY, y1 - y0];
    const order =
      best === null ? -1 : distance - best.distance || orth - best.orth || bestLength - length;
    if (order > 0) continue;
    best = { id, distance, orth, mode };
    bestLength = length;
  }
  return best;
}

function nearestBar(
  table: CandidateTable,
  hit: HitGeometry,
  extended: ExtendedAabbIndex,
  barLayers: ReadonlySet<number> | undefined,
  px: number,
  py: number,
  search: NearestSearch,
): SpanNearestResult | null {
  if (barLayers === undefined || barLayers.size === 0) return null;
  if (search.mode === "y" || search.mode === "xy") return null;
  const panel = panelAt(table, px, py, search.panelId);
  if (panel === undefined) return null;
  const { x, y, width, height } = panel;
  const span = table.flip ? height : width;
  let best: SpanNearestResult | null = null;
  for (let reach = 1; best === null && reach < span * 4; reach *= 4) {
    // 1px margin keeps zero-length bars that float rounding puts just past the baseline.
    const [reachX, reachY] = table.flip ? [width + 1, reach] : [reach, height + 1];
    const [marginX, marginY] = table.flip ? [1, 0] : [0, 1];
    const ids: number[] = [];
    extended.addIntersecting(
      Math.max(x - marginX, px - reachX),
      Math.max(y - marginY, py - reachY),
      Math.min(x + width + marginX, px + reachX),
      Math.min(y + height + marginY, py + reachY),
      ids,
    );
    best = closestBar(table, hit, barLayers, ids, px, py, search.mode === "x" ? "x" : "exact");
  }
  return best;
}

export function findNearest(
  table: CandidateTable,
  hit: HitGeometry,
  filled: FilledSpanIndex,
  points: PointSpatialIndex,
  extended: ExtendedAabbIndex,
  barLayers: ReadonlySet<number> | undefined,
  px: number,
  py: number,
  search: NearestSearch,
): CandidateMatch | null {
  const { mode, maxDistance } = search;
  if (mode === "auto" && Number.isNaN(maxDistance)) return null;
  const probe = hit.probePoint(px, py);
  const unboundedAutoX = mode === "auto" && search.unboundedAutoX === true;
  const boundedSearch = unboundedAutoX ? { ...search, maxDistance: 24 } : search;
  let best =
    mode === "x" || mode === "y"
      ? closestOnAxis(table, filled, points, extended, probe, px, py, search, mode)
      : closestInRadius(table, filled, points, extended, probe, px, py, boundedSearch, mode);
  best ??= nearestBar(table, hit, extended, barLayers, px, py, boundedSearch);
  if (best === null && unboundedAutoX && panelAt(table, px, py, search.panelId) !== undefined) {
    // Extra pixel keeps a mark that rounding could put just outside.
    const closest = points.closestAlong("auto", px, py, search.panelId) + 1;
    const ids = points.shortlistNearest(px, py, mode, closest, extended, true);
    best = bestOnShortlist(
      table,
      filled,
      points,
      probe,
      px,
      py,
      { ...search, maxDistance: Infinity },
      ids,
      true,
    );
  }
  if (best === null) return null;
  const found = table.fact(best.id);
  return found === null ? null : { ...found, distance: best.distance, mode: best.mode };
}
