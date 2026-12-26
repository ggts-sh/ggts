import { AUTO_MODES } from "../../../src/candidate-auto-mode.ts";
import { createHitGeometry, type HitProbePoint } from "../../../src/candidate-hit-geometry.ts";
import { FilledSpanIndex, hasAxisValue } from "../../../src/candidate-store-filled-spans.ts";
import { buildCandidateTable, type CandidateTable } from "../../../src/candidate-store-indexes.ts";
import { PointSpatialIndex } from "../../../src/candidate-store-point-spatial.ts";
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

function evaluateCandidate(
  table: CandidateTable,
  filled: FilledSpanIndex,
  pointIndex: PointSpatialIndex,
  probe: HitProbePoint,
  id: number,
  px: number,
  py: number,
  isAuto: boolean,
  explicitMode: ResolvedCandidateInspectMode,
  cap: number,
  unboundedAutoX: boolean,
): MatchSummary | null {
  if (filled.isFilled(id)) {
    if (!filled.isSpanRepresentative(id)) return null;
    return filled.nearestInSpan(id, px, py, isAuto, explicitMode, cap, probe, unboundedAutoX);
  }
  const resolvedMode = isAuto ? AUTO_MODES[table.autoModes[id]!]! : explicitMode;
  if (!hasAxisValue(id, resolvedMode, table.hasX, table.hasY)) return null;
  if (resolvedMode === "exact") {
    const distance = probe.distance(id);
    return distance === null ? null : { id, distance, orth: 0, mode: resolvedMode };
  }
  const modeLimit = unboundedAutoX && resolvedMode !== "x" ? Math.min(24, cap) : cap;
  const measured = pointIndex.measureSnap(id, resolvedMode, px, py, modeLimit);
  return measured === null ? null : { id, ...measured, mode: resolvedMode };
}

/**
 * Independent full-scan oracle over every candidate (no shortlist pruning).
 * The topmost mark must win a tie although the lowest id comes first.
 */
export function scanEveryCandidate(plotScene: Scene, storeOptions: CandidateStoreOptions) {
  const table = buildCandidateTable(plotScene, storeOptions);
  const hit = createHitGeometry(table);
  const filled = new FilledSpanIndex(table);
  const pointIndex = new PointSpatialIndex(table, filled);
  return (
    px: number,
    py: number,
    request: { mode: CandidateInspectMode; maxDistance: number; panelId?: string },
  ) => {
    const { mode, maxDistance, panelId } = request;
    if (mode === "auto" && Number.isNaN(maxDistance)) return null;
    const isAuto = mode === "auto";
    const explicitMode: ResolvedCandidateInspectMode = isAuto ? "exact" : mode;
    const unboundedAutoX = isAuto && maxDistance === -Infinity;
    const probe = hit.probePoint(px, py);

    const evaluate = (limit: number): MatchSummary | null => {
      let best: MatchSummary | null = null;
      let bestGeometric = false;
      for (let id = 0; id < table.n; id++) {
        if (panelId !== undefined && table.panelAt(id).id !== panelId) continue;
        const cap = best === null ? limit : Math.min(best.distance, limit);
        const candidate = evaluateCandidate(
          table,
          filled,
          pointIndex,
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
