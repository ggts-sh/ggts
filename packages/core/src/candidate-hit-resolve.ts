/** Named topmost-hit policy: reverse paint order and within-batch tie-breaks. */
import { pathRange, pathSemanticNeighborRange, pathSubpathIndex } from "./candidate-geometry.js";
import type { HitGeometry, HitProbePoint } from "./candidate-hit-geometry.js";
import { closestPathEdge } from "./candidate-path-geometry.js";
import type { ExtendedAabbIndex } from "./candidate-store-extended-aabb.js";
import type { FilledSpanIndex } from "./candidate-store-filled-spans.js";
import type { CandidateTable } from "./candidate-store-indexes.js";
import type { PointSpatialIndex } from "./candidate-store-point-spatial.js";
import type { CandidateFacts } from "./candidate-store-types.js";
import type { Scene } from "./scene.js";

type HitCandidate = {
  candidateId: number;
  batchIndex: number;
  primitive: number;
  distance: number;
  pathStart: number;
  pathEdge: number;
  anchorDistance: number;
  semanticAnchors: boolean;
};

function regularPathHit(
  table: CandidateTable,
  id: number,
  batch: Scene["batches"][number],
  panel: NonNullable<Scene["panels"][number]>,
  px: number,
  py: number,
  probe: HitProbePoint,
): HitCandidate | null {
  const distance = probe.distance(id);
  if (distance === null) return null;
  const primitive = table.primitiveIds[id]!;
  const range = batch.kind === "paths" ? pathRange(batch, primitive) : null;
  const pathStart = range?.[0] ?? -1;
  let pathEdge = Infinity;
  let candidateId = id;
  let anchorDistance = Math.hypot(table.xs[id]! - px, table.ys[id]! - py);
  if (batch.kind === "paths" && batch.fills === undefined && range !== null) {
    const localX = px - panel.x;
    const localY = py - panel.y;
    const subpath = pathSubpathIndex(batch.pathOffsets, primitive);
    const slop =
      (subpath === null ? batch.linewidth : (batch.linewidths?.[subpath] ?? batch.linewidth)) / 2 +
      table.hitTolerance;
    pathEdge = closestPathEdge(
      batch,
      pathSemanticNeighborRange(batch, primitive),
      localX,
      localY,
      slop,
    );
    if (!Number.isFinite(pathEdge)) return null;
    if (batch.semanticAnchors === undefined) {
      const firstDistance = Math.hypot(
        batch.positions[pathEdge * 2]! - localX,
        batch.positions[pathEdge * 2 + 1]! - localY,
      );
      const secondDistance = Math.hypot(
        batch.positions[(pathEdge + 1) * 2]! - localX,
        batch.positions[(pathEdge + 1) * 2 + 1]! - localY,
      );
      candidateId = id - primitive + (firstDistance <= secondDistance ? pathEdge : pathEdge + 1);
      anchorDistance = Math.min(firstDistance, secondDistance);
    }
  }
  return {
    candidateId,
    batchIndex: table.batchIds[id]!,
    primitive,
    distance,
    pathStart,
    pathEdge,
    anchorDistance,
    semanticAnchors: batch.kind === "paths" && batch.semanticAnchors !== undefined,
  };
}

function improvesWithinBatch(candidate: HitCandidate, best: HitCandidate | null): boolean {
  if (best === null) return true;
  if (candidate.pathStart !== -1 || best.pathStart !== -1) {
    if (candidate.pathStart !== best.pathStart) return candidate.pathStart > best.pathStart;
    if (candidate.semanticAnchors || best.semanticAnchors) {
      if (candidate.pathEdge !== best.pathEdge) return candidate.pathEdge < best.pathEdge;
      return (
        candidate.anchorDistance < best.anchorDistance ||
        (candidate.anchorDistance === best.anchorDistance && candidate.primitive < best.primitive)
      );
    }
    return candidate.pathEdge < best.pathEdge;
  }
  return candidate.primitive > best.primitive;
}

/** Resolve the topmost candidate under (px, py), or null when nothing hits. */
export function resolveTopmostHit(
  table: CandidateTable,
  hit: HitGeometry,
  points: PointSpatialIndex,
  filled: FilledSpanIndex,
  extended: ExtendedAabbIndex,
  px: number,
  py: number,
): CandidateFacts | null {
  const probe = hit.probePoint(px, py);
  const pointHit = points.topmostHit(px, py);
  let best: HitCandidate | null =
    pointHit === null
      ? null
      : {
          candidateId: pointHit.candidateId,
          batchIndex: pointHit.batchIndex,
          primitive: pointHit.primitive,
          distance: pointHit.distance,
          pathStart: -1,
          pathEdge: Infinity,
          anchorDistance: pointHit.distance,
          semanticAnchors: false,
        };
  const extendedIds: number[] = [];
  extended.addIntersecting(px, py, px, py, extendedIds);
  extendedIds.sort((a, b) => b - a);
  for (const id of extendedIds) {
    const batchIndex = table.batchIds[id]!;
    if (best !== null && batchIndex < best.batchIndex) continue;
    const batch = table.scene.batches[batchIndex]!;
    if (batch.kind === "glyphs") continue;
    const panel = table.scene.panels[table.panelIds[id]!];
    if (table.outsidePanel(panel, px, py)) continue;
    let candidate: HitCandidate | null;
    if (filled.isFilled(id) && batch.kind === "paths" && batch.fills !== undefined) {
      const spanHit = filled.resolveHit(id, px, py, probe);
      candidate =
        spanHit === null
          ? null
          : {
              candidateId: spanHit.candidateId,
              batchIndex,
              primitive: spanHit.primitive,
              distance: spanHit.anchorDistance,
              pathStart: spanHit.pathStart,
              pathEdge: Infinity,
              anchorDistance: spanHit.anchorDistance,
              semanticAnchors: true,
            };
    } else {
      candidate =
        panel === undefined ? null : regularPathHit(table, id, batch, panel, px, py, probe);
    }
    if (candidate === null) continue;
    if (
      best === null ||
      candidate.batchIndex > best.batchIndex ||
      (candidate.batchIndex === best.batchIndex && improvesWithinBatch(candidate, best))
    ) {
      best = candidate;
    }
  }
  return table.fact(best?.candidateId ?? -1);
}
