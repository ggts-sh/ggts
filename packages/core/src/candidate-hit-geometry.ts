/**
 * One hit-geometry ops object per mark kind (distance / contains / intersects / aabb).
 * Callers dispatch through {@link createHitGeometry} instead of parallel kind-switches.
 */
import {
  insidePath,
  pathRange,
  pathSemanticNeighborRange,
  pathSubpathIndex,
  pointHitDistance,
  segmentDistance,
  segmentIntersectsRect,
} from "./candidate-geometry.js";
import {
  pathSegmentsIntersectRect,
  pathSubpathAabb,
  pathVertexStrokeAabb,
} from "./candidate-path-geometry.js";
import { MAX_DRAWN_EDGE_POINTS, drawnEdgeInto } from "./path-step.js";
import type { CandidateTable } from "./candidate-store-indexes.js";
import type { GeometryBatch } from "./scene.js";

type Aabb = readonly [minX: number, minY: number, maxX: number, maxY: number];

/** Hit predicates for one probe point; owns its fill-containment cache. */
export type HitProbePoint = {
  distance(id: number): number | null;
  contains(id: number): boolean;
};

/** Hit predicate for one probe rect; owns its rect-center containment cache. */
export type HitProbeRect = {
  intersects(id: number): boolean;
};

export type HitGeometry = {
  probePoint(px: number, py: number): HitProbePoint;
  probeRect(loX: number, loY: number, hiX: number, hiY: number): HitProbeRect;
  aabb(id: number, pathAabbCache?: Map<string, Aabb>): Aabb;
};

type KindOps = {
  distance(
    table: CandidateTable,
    id: number,
    px: number,
    py: number,
    pathContainment: Map<string, boolean>,
  ): number | null;
  contains(
    table: CandidateTable,
    id: number,
    px: number,
    py: number,
    pathContainment: Map<string, boolean>,
  ): boolean;
  intersects(
    table: CandidateTable,
    id: number,
    loX: number,
    loY: number,
    hiX: number,
    hiY: number,
    rectContainment: Map<number, boolean>,
  ): boolean;
  aabb(table: CandidateTable, id: number, pathAabbCache?: Map<string, Aabb>): Aabb;
};

function localPoint(table: CandidateTable, id: number, px: number, py: number) {
  const panel = table.panelAt(id);
  return { x: px - panel.x, y: py - panel.y, panel };
}

function anchorInRect(
  table: CandidateTable,
  id: number,
  loX: number,
  loY: number,
  hiX: number,
  hiY: number,
): boolean {
  const x = table.xs[id]!;
  const y = table.ys[id]!;
  return x >= loX && x <= hiX && y >= loY && y <= hiY;
}

const pointsOps: KindOps = {
  contains: () => false,
  distance(table, id, px, py) {
    const batch = table.batchAt(id);
    if (batch.kind !== "points") return null;
    return pointHitDistance(
      batch,
      table.primitiveIds[id]!,
      px - table.xs[id]!,
      py - table.ys[id]!,
      table.hitTolerance,
    );
  },
  intersects: anchorInRect,
  aabb(table, id) {
    const batch = table.batchAt(id);
    const size =
      batch.kind === "points" ? (batch.sizes?.[table.primitiveIds[id]!] ?? batch.size) : 0;
    const pad = size + table.hitTolerance;
    const x = table.xs[id]!;
    const y = table.ys[id]!;
    return [x - pad, y - pad, x + pad, y + pad];
  },
};

const glyphsOps: KindOps = {
  contains: () => false,
  distance: () => null,
  intersects: anchorInRect,
  aabb(table, id) {
    const batch = table.batchAt(id);
    const x = table.xs[id]!;
    const y = table.ys[id]!;
    const pad = (batch.kind === "glyphs" ? batch.size : 0) + table.hitTolerance;
    return [x - pad, y - pad, x + pad, y + pad];
  },
};

const rectsOps: KindOps = {
  contains(table, id, px, py) {
    const batch = table.batchAt(id);
    if (batch.kind !== "rects") return false;
    const { x, y } = localPoint(table, id, px, py);
    const i = table.primitiveIds[id]!;
    const rx = batch.rects[i * 4]!;
    const ry = batch.rects[i * 4 + 1]!;
    const rw = batch.rects[i * 4 + 2]!;
    const rh = batch.rects[i * 4 + 3]!;
    return (
      x >= Math.min(rx, rx + rw) &&
      x <= Math.max(rx, rx + rw) &&
      y >= Math.min(ry, ry + rh) &&
      y <= Math.max(ry, ry + rh)
    );
  },
  distance(table, id, px, py, pathContainment) {
    return rectsOps.contains(table, id, px, py, pathContainment) ? 0 : null;
  },
  intersects(table, id, loX, loY, hiX, hiY) {
    const batch = table.batchAt(id);
    if (batch.kind !== "rects") return false;
    const panel = table.panelAt(id);
    const i = table.primitiveIds[id]!;
    const x = panel.x + batch.rects[i * 4]!;
    const y = panel.y + batch.rects[i * 4 + 1]!;
    const w = batch.rects[i * 4 + 2]!;
    const h = batch.rects[i * 4 + 3]!;
    const otherX = x + w;
    const otherY = y + h;
    return (
      Math.min(x, otherX) <= hiX &&
      Math.max(x, otherX) >= loX &&
      Math.min(y, otherY) <= hiY &&
      Math.max(y, otherY) >= loY
    );
  },
  aabb(table, id) {
    const batch = table.batchAt(id);
    if (batch.kind !== "rects") return [0, 0, 0, 0];
    const panel = table.panelAt(id);
    const i = table.primitiveIds[id]!;
    const rx = panel.x + batch.rects[i * 4]!;
    const ry = panel.y + batch.rects[i * 4 + 1]!;
    const rw = batch.rects[i * 4 + 2]!;
    const rh = batch.rects[i * 4 + 3]!;
    return [
      Math.min(rx, rx + rw),
      Math.min(ry, ry + rh),
      Math.max(rx, rx + rw),
      Math.max(ry, ry + rh),
    ];
  },
};

const segmentsOps: KindOps = {
  contains: () => false,
  distance(table, id, px, py) {
    const batch = table.batchAt(id);
    if (batch.kind !== "segments") return null;
    const { x, y } = localPoint(table, id, px, py);
    const i = table.primitiveIds[id]!;
    let d = Infinity;
    const renderStart = batch.renderPathOffsets?.[i];
    const renderEnd = batch.renderPathOffsets?.[i + 1];
    if (
      batch.renderPositions !== undefined &&
      renderStart !== undefined &&
      renderEnd !== undefined
    ) {
      for (let edge = renderStart; edge + 1 < renderEnd; edge++) {
        d = Math.min(
          d,
          segmentDistance(
            x,
            y,
            batch.renderPositions[edge * 2]!,
            batch.renderPositions[edge * 2 + 1]!,
            batch.renderPositions[(edge + 1) * 2]!,
            batch.renderPositions[(edge + 1) * 2 + 1]!,
          ),
        );
      }
    } else {
      d = segmentDistance(
        x,
        y,
        batch.segments[i * 4]!,
        batch.segments[i * 4 + 1]!,
        batch.segments[i * 4 + 2]!,
        batch.segments[i * 4 + 3]!,
      );
    }
    return d <= (batch.linewidths?.[i] ?? batch.linewidth) / 2 + table.hitTolerance ? d : null;
  },
  intersects(table, id, loX, loY, hiX, hiY) {
    const batch = table.batchAt(id);
    if (batch.kind !== "segments") return false;
    const panel = table.panelAt(id);
    const i = table.primitiveIds[id]!;
    const renderStart = batch.renderPathOffsets?.[i];
    const renderEnd = batch.renderPathOffsets?.[i + 1];
    if (
      batch.renderPositions !== undefined &&
      renderStart !== undefined &&
      renderEnd !== undefined
    ) {
      for (let edge = renderStart; edge + 1 < renderEnd; edge++) {
        const x1 = panel.x + batch.renderPositions[edge * 2]!;
        const y1 = panel.y + batch.renderPositions[edge * 2 + 1]!;
        const x2 = panel.x + batch.renderPositions[(edge + 1) * 2]!;
        const y2 = panel.y + batch.renderPositions[(edge + 1) * 2 + 1]!;
        if (segmentIntersectsRect(x1, y1, x2, y2, loX, loY, hiX, hiY)) return true;
      }
      return false;
    }
    const x1 = panel.x + batch.segments[i * 4]!;
    const y1 = panel.y + batch.segments[i * 4 + 1]!;
    const x2 = panel.x + batch.segments[i * 4 + 2]!;
    const y2 = panel.y + batch.segments[i * 4 + 3]!;
    return segmentIntersectsRect(x1, y1, x2, y2, loX, loY, hiX, hiY);
  },
  aabb(table, id) {
    const batch = table.batchAt(id);
    if (batch.kind !== "segments") return [0, 0, 0, 0];
    const panel = table.panelAt(id);
    const i = table.primitiveIds[id]!;
    const pad = (batch.linewidths?.[i] ?? batch.linewidth) / 2 + table.hitTolerance;
    const renderStart = batch.renderPathOffsets?.[i];
    const renderEnd = batch.renderPathOffsets?.[i + 1];
    if (
      batch.renderPositions !== undefined &&
      renderStart !== undefined &&
      renderEnd !== undefined &&
      renderEnd > renderStart
    ) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let vertex = renderStart; vertex < renderEnd; vertex++) {
        const x = panel.x + batch.renderPositions[vertex * 2]!;
        const y = panel.y + batch.renderPositions[vertex * 2 + 1]!;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
      return [minX - pad, minY - pad, maxX + pad, maxY + pad];
    }
    const x1 = panel.x + batch.segments[i * 4]!;
    const y1 = panel.y + batch.segments[i * 4 + 1]!;
    const x2 = panel.x + batch.segments[i * 4 + 2]!;
    const y2 = panel.y + batch.segments[i * 4 + 3]!;
    return [
      Math.min(x1, x2) - pad,
      Math.min(y1, y2) - pad,
      Math.max(x1, x2) + pad,
      Math.max(y1, y2) + pad,
    ];
  },
};

const pathsOps: KindOps = {
  contains(table, id, px, py, pathContainment) {
    const batch = table.batchAt(id);
    if (batch.kind !== "paths" || batch.fills === undefined) return false;
    const { x, y } = localPoint(table, id, px, py);
    const range = pathRange(batch, table.primitiveIds[id]!);
    if (range === null) return false;
    const containmentKey = `${table.batchIds[id]}:${range[0]}:${range[1]}`;
    let contained = pathContainment.get(containmentKey);
    if (contained === undefined) {
      contained = insidePath(batch, range[0], range[1], x, y);
      pathContainment.set(containmentKey, contained);
    }
    return contained;
  },
  distance(table, id, px, py, pathContainment) {
    const batch = table.batchAt(id);
    if (batch.kind !== "paths") return null;
    const { x, y } = localPoint(table, id, px, py);
    const i = table.primitiveIds[id]!;
    const range = pathRange(batch, i);
    if (batch.fills !== undefined && range !== null) {
      return pathsOps.contains(table, id, px, py, pathContainment)
        ? Math.hypot(px - table.xs[id]!, py - table.ys[id]!)
        : null;
    }
    let d = Infinity;
    const semanticRange = pathSemanticNeighborRange(batch, i);
    if (range !== null && semanticRange !== null) {
      // Walk the drawn polyline so a stepped stroke measures against the stairs
      // the renderer draws, not the chord between authored vertices.
      const drawn: number[] = Array.from({ length: MAX_DRAWN_EDGE_POINTS * 2 }, () => 0);
      for (let edge = semanticRange[0]; edge < semanticRange[1]; edge++) {
        const points = drawnEdgeInto(
          drawn,
          batch.positions[edge * 2]!,
          batch.positions[edge * 2 + 1]!,
          batch.positions[(edge + 1) * 2]!,
          batch.positions[(edge + 1) * 2 + 1]!,
          batch.curve,
        );
        for (let leg = 0; leg + 1 < points; leg++) {
          d = Math.min(
            d,
            segmentDistance(
              x,
              y,
              drawn[leg * 2]!,
              drawn[leg * 2 + 1]!,
              drawn[(leg + 1) * 2]!,
              drawn[(leg + 1) * 2 + 1]!,
            ),
          );
        }
      }
    }
    const subpath = pathSubpathIndex(batch.pathOffsets, i);
    const linewidth =
      subpath === null ? batch.linewidth : (batch.linewidths?.[subpath] ?? batch.linewidth);
    return d <= linewidth / 2 + table.hitTolerance ? d : null;
  },
  intersects(table, id, loX, loY, hiX, hiY, rectContainment) {
    const batch = table.batchAt(id);
    if (batch.kind !== "paths") return false;
    const panel = table.panelAt(id);
    const i = table.primitiveIds[id]!;
    if (anchorInRect(table, id, loX, loY, hiX, hiY)) return true;
    const range = pathRange(batch, i);
    if (range === null) return false;
    const semanticRange = pathSemanticNeighborRange(batch, i);
    if (
      semanticRange !== null &&
      pathSegmentsIntersectRect(batch, panel.x, panel.y, semanticRange, loX, loY, hiX, hiY)
    )
      return true;
    if (batch.fills !== undefined) {
      // Rect-CENTER containment is identical for every candidate on this
      // subpath (a batch belongs to one panel), so cache it per probe rect.
      // rectContainment is valid for ONE rect and caches a different
      // predicate than contains' point-containment map — never share the two.
      // A number, because a brush asks for the key of each vertex.
      const containmentKey = range[0] * table.scene.batches.length + table.batchIds[id]!;
      let contained = rectContainment.get(containmentKey);
      if (contained === undefined) {
        const centerX = (loX + hiX) / 2 - panel.x;
        const centerY = (loY + hiY) / 2 - panel.y;
        contained = insidePath(batch, range[0], range[1], centerX, centerY);
        rectContainment.set(containmentKey, contained);
      }
      if (contained) return true;
    }
    return false;
  },
  aabb(table, id, pathAabbCache) {
    const batch = table.batchAt(id);
    if (batch.kind !== "paths") return [0, 0, 0, 0];
    const panel = table.panelAt(id);
    const i = table.primitiveIds[id]!;
    const range = pathRange(batch, i);
    if (range === null) {
      const x = table.xs[id]!;
      const y = table.ys[id]!;
      return [x, y, x, y];
    }
    if (batch.fills === undefined) {
      return pathVertexStrokeAabb(
        batch,
        panel.x,
        panel.y,
        i,
        range[0],
        range[1],
        table.hitTolerance,
      );
    }
    const cacheKey = `${table.batchIds[id]}:${range[0]}:${range[1]}`;
    let box = pathAabbCache?.get(cacheKey);
    if (box === undefined) {
      box = pathSubpathAabb(
        batch,
        panel.x,
        panel.y,
        range[0],
        range[1],
        table.xs[id]!,
        table.ys[id]!,
        table.hitTolerance,
      );
      pathAabbCache?.set(cacheKey, box);
    }
    return box;
  },
};

/** Dispatch table: one ops object per mark kind. */
const MARK_HIT_GEOMETRY = {
  points: pointsOps,
  rects: rectsOps,
  segments: segmentsOps,
  paths: pathsOps,
  glyphs: glyphsOps,
} as const satisfies Record<GeometryBatch["kind"], KindOps>;

/** Build id-keyed hit geometry that dispatches through {@link MARK_HIT_GEOMETRY}. */
export function createHitGeometry(table: CandidateTable): HitGeometry {
  const opsFor = (id: number): KindOps => MARK_HIT_GEOMETRY[table.batchAt(id).kind];
  return {
    probePoint(px, py) {
      // Point-containment verdicts are identical for every candidate on a
      // subpath, so the probe caches them — and only for this (px, py).
      const pathContainment = new Map<string, boolean>();
      return {
        distance: (id) => opsFor(id).distance(table, id, px, py, pathContainment),
        contains: (id) => opsFor(id).contains(table, id, px, py, pathContainment),
      };
    },
    probeRect(loX, loY, hiX, hiY) {
      // Rect-CENTER containment is a different predicate than point
      // containment; the probe scopes its cache to this one rect.
      const rectContainment = new Map<number, boolean>();
      return {
        intersects: (id) => opsFor(id).intersects(table, id, loX, loY, hiX, hiY, rectContainment),
      };
    },
    aabb: (id, pathAabbCache) => opsFor(id).aabb(table, id, pathAabbCache),
  };
}
