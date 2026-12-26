import { AUTO_MODES } from "../../../src/candidate-auto-mode.ts";
import { pathRange } from "../../../src/candidate-geometry.ts";
import { createHitGeometry, type HitProbePoint } from "../../../src/candidate-hit-geometry.ts";
import { hasAxisValue, snapDistance } from "../../../src/candidate-store-filled-spans.ts";
import { buildCandidateTable, type CandidateTable } from "../../../src/candidate-store-indexes.ts";
import type {
  CandidateInspectMode,
  CandidateStoreOptions,
  ResolvedCandidateInspectMode,
} from "../../../src/candidate-store-types.ts";
import type { Scene } from "../../../src/scene.ts";

type MatchSummary = {
  id: number;
  distance: number;
  orth: number;
  mode: ResolvedCandidateInspectMode;
};

function beatsBest(
  candidate: MatchSummary,
  geometric: boolean,
  best: MatchSummary | null,
  bestGeometric: boolean,
): boolean {
  if (!geometric && bestGeometric) return false;
  if (best === null || geometric !== bestGeometric) return true;
  if (candidate.distance !== best.distance) return candidate.distance < best.distance;
  if (candidate.orth !== best.orth) return candidate.orth < best.orth;
  return candidate.id > best.id;
}

function collectFilledSpanStarts(table: CandidateTable): Int32Array {
  const spanEnd = new Int32Array(table.n);
  for (let id = 0; id < table.n;) {
    const batchIndex = table.batchIds[id]!;
    const batch = table.scene.batches[batchIndex]!;
    if (batch.kind !== "paths" || batch.fills === undefined) {
      spanEnd[id] = -1;
      id++;
      continue;
    }
    const range = pathRange(batch, table.primitiveIds[id]!);
    const range0 = range?.[0] ?? -1;
    const range1 = range?.[1] ?? -1;
    const startId = id;
    id++;
    while (id < table.n && table.batchIds[id] === batchIndex) {
      const next = table.primitiveIds[id]!;
      if (next < range0 || next >= range1) break;
      id++;
    }
    for (let j = startId; j < id; j++) spanEnd[j] = j === startId ? id : -2;
  }
  return spanEnd;
}

function scanFilledSpanLinear(
  table: CandidateTable,
  start: number,
  end: number,
  px: number,
  py: number,
  isAuto: boolean,
  explicitMode: ResolvedCandidateInspectMode,
  cap: number,
  probe: HitProbePoint,
  unboundedAutoX: boolean,
): MatchSummary | null {
  if ((isAuto || explicitMode === "exact") && probe.distance(start) !== null) {
    let bestId = -1;
    let bestDistance = Infinity;
    for (let id = end - 1; id >= start; id--) {
      const mode = isAuto ? AUTO_MODES[table.autoModes[id]!]! : explicitMode;
      if (mode !== "exact") continue;
      const distance = Math.hypot(table.xs[id]! - px, table.ys[id]! - py);
      if (distance < bestDistance) {
        bestId = id;
        bestDistance = distance;
      }
    }
    if (bestId >= 0) return { id: bestId, distance: bestDistance, orth: 0, mode: "exact" };
  }
  let best: MatchSummary | null = null;
  for (let id = end - 1; id >= start; id--) {
    const mode = isAuto ? AUTO_MODES[table.autoModes[id]!]! : explicitMode;
    if (mode === "exact" || !hasAxisValue(id, mode, table.hasX, table.hasY)) continue;
    const limit = unboundedAutoX && mode !== "x" ? Math.min(24, cap) : cap;
    const measured = snapDistance(id, mode, table.flip, px, py, table.xs, table.ys, limit);
    if (measured === null) continue;
    const candidate: MatchSummary = { id, ...measured, mode };
    if (beatsBest(candidate, false, best, false)) best = candidate;
  }
  return best;
}

function evaluateCandidate(
  table: CandidateTable,
  filledSpanEnd: Int32Array,
  probe: HitProbePoint,
  id: number,
  px: number,
  py: number,
  isAuto: boolean,
  explicitMode: ResolvedCandidateInspectMode,
  cap: number,
  unboundedAutoX: boolean,
): MatchSummary | null {
  const end = filledSpanEnd[id]!;
  if (end >= 0) {
    return scanFilledSpanLinear(
      table,
      id,
      end,
      px,
      py,
      isAuto,
      explicitMode,
      cap,
      probe,
      unboundedAutoX,
    );
  }
  if (end === -2) return null;
  const resolvedMode = isAuto ? AUTO_MODES[table.autoModes[id]!]! : explicitMode;
  if (!hasAxisValue(id, resolvedMode, table.hasX, table.hasY)) return null;
  if (resolvedMode === "exact") {
    const distance = probe.distance(id);
    return distance === null ? null : { id, distance, orth: 0, mode: resolvedMode };
  }
  const modeLimit = unboundedAutoX && resolvedMode !== "x" ? Math.min(24, cap) : cap;
  const measured = snapDistance(
    id,
    resolvedMode,
    table.flip,
    px,
    py,
    table.xs,
    table.ys,
    modeLimit,
  );
  return measured === null ? null : { id, ...measured, mode: resolvedMode };
}

/**
 * Independent full-scan oracle over every candidate (no shortlist pruning and
 * no FilledSpanIndex sorted-order fast path). The topmost mark must win a tie
 * although the lowest id comes first.
 */
export function scanEveryCandidate(plotScene: Scene, storeOptions: CandidateStoreOptions) {
  const table = buildCandidateTable(plotScene, storeOptions);
  const hit = createHitGeometry(table);
  const filledSpanEnd = collectFilledSpanStarts(table);
  return (
    px: number,
    py: number,
    request: {
      mode: CandidateInspectMode;
      maxDistance: number;
      panelId?: string;
      unboundedAutoX?: boolean;
    },
  ) => {
    const { mode, maxDistance, panelId } = request;
    if (mode === "auto" && Number.isNaN(maxDistance)) return null;
    const isAuto = mode === "auto";
    const explicitMode: ResolvedCandidateInspectMode = isAuto ? "exact" : mode;
    const unboundedAutoX = isAuto && request.unboundedAutoX === true;
    const probe = hit.probePoint(px, py);

    const evaluate = (limit: number): MatchSummary | null => {
      let best: MatchSummary | null = null;
      let bestGeometric = false;
      for (let id = 0; id < table.n; id++) {
        if (panelId !== undefined && table.panelAt(id).id !== panelId) continue;
        const cap = best === null ? limit : Math.min(best.distance, limit);
        const candidate = evaluateCandidate(
          table,
          filledSpanEnd,
          probe,
          id,
          px,
          py,
          isAuto,
          explicitMode,
          cap,
          unboundedAutoX,
        );
        if (candidate === null) continue;
        const geometric = isAuto && candidate.mode === "exact";
        if (beatsBest(candidate, geometric, best, bestGeometric)) {
          best = candidate;
          bestGeometric = geometric;
        }
      }
      return best;
    };

    let best = evaluate(unboundedAutoX ? 24 : maxDistance);
    if (best === null && unboundedAutoX) {
      const inPanel = plotScene.panels.some(
        (panel) =>
          (panelId === undefined || panel.id === panelId) &&
          px >= panel.x &&
          px <= panel.x + panel.width &&
          py >= panel.y &&
          py <= panel.y + panel.height,
      );
      if (inPanel) best = evaluate(Infinity);
    }
    return best;
  };
}
