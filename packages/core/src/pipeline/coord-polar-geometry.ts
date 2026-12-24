/**
 * Polar projection of completed geometry batches (rects → annular sectors).
 */
import type { PanelCoordProjector } from "../coord-projector.js";
import type { GeometryBatch, PathsBatch, RectsBatch } from "../scene.js";

import { projectPoint, type CoordTessellationBudget } from "./coord-tessellation.js";
import type { PipelineWarning } from "./types.js";

/** Samples per rect edge under polar (outer/inner arcs need denser sampling). */
const POLAR_RECT_EDGE_SAMPLES = 16;
const POLAR_RECT_VERTICES = 4 * POLAR_RECT_EDGE_SAMPLES;

/**
 * Convert axis-aligned panel rects into closed polar sector paths and project
 * point/glyph anchors. Mutates `batches` in place where possible; rect batches
 * are replaced with path batches in the returned array.
 */
export function projectPolarGeometryBatches(
  batches: GeometryBatch[],
  projector: PanelCoordProjector,
  width: number,
  height: number,
  _warnings: PipelineWarning[],
  _sharedBudget?: CoordTessellationBudget,
): GeometryBatch[] {
  if (projector.polar === undefined) return batches;
  const out: GeometryBatch[] = [];
  for (const batch of batches) {
    if (batch.kind === "rects") {
      out.push(rectsToPolarPaths(batch, projector, width, height));
      continue;
    }
    if (batch.kind === "points" || batch.kind === "glyphs") {
      const pos = batch.positions;
      for (let i = 0; i < pos.length; i += 2) {
        const [x, y] = projectPoint(projector, width, height, pos[i]!, pos[i + 1]!);
        pos[i] = x;
        pos[i + 1] = y;
      }
      if (batch.kind === "glyphs" && batch.repelAnchors !== undefined) {
        const anchors = batch.repelAnchors;
        for (let i = 0; i < anchors.length; i += 2) {
          const [x, y] = projectPoint(projector, width, height, anchors[i]!, anchors[i + 1]!);
          anchors[i] = x;
          anchors[i + 1] = y;
        }
      }
      out.push(batch);
      continue;
    }
    // paths / segments: handled by projectGeometryBatch tessellation
    out.push(batch);
  }
  return out;
}

function rectsToPolarPaths(
  batch: RectsBatch,
  projector: PanelCoordProjector,
  width: number,
  height: number,
): PathsBatch {
  const n = batch.rects.length / 4;
  const count = n * POLAR_RECT_VERTICES;
  const positions = new Float32Array(count * 2);
  const rowIndex = new Uint32Array(count);
  const semanticAnchors = new Uint8Array(count);
  const semanticIndex = new Uint32Array(count);
  const pathOffsets = new Uint32Array(n + 1);
  const fills: (string | null)[] = [];
  const strokes: (string | null)[] = [];

  for (let i = 0; i < n; i++) {
    const start = i * POLAR_RECT_VERTICES;
    const end = start + POLAR_RECT_VERTICES;
    writePolarRect(positions, start, batch, i, projector, width, height);
    rowIndex.fill(batch.rowIndex[i] ?? 0xffffffff, start, end);
    semanticAnchors[start] = 1;
    semanticIndex.fill(i, start, end);
    pathOffsets[i + 1] = end;
    fills.push(batch.fills?.[i] ?? batch.fill);
    strokes.push(batch.strokes?.[i] ?? batch.stroke ?? null);
  }

  const hasStroke =
    strokes.some((s) => s !== null) ||
    batch.strokeWidth !== undefined ||
    batch.strokeWidths !== undefined;
  const pathBatch: PathsBatch = {
    kind: "paths",
    layerIndex: batch.layerIndex,
    panelIndex: batch.panelIndex,
    positions,
    rowIndex,
    semanticAnchors,
    semanticIndex,
    pathOffsets,
    strokes,
    fills,
    closed: true,
    // Preserve author outlines: explicit strokeWidth, else a 1px hairline when a
    // stroke color is present. No stroke color + no width → unstroked sectors.
    linewidth: batch.strokeWidth ?? (hasStroke ? 1 : 0),
    alpha: batch.alphas === undefined ? batch.alpha : 1,
    curve: "linear",
    ...sectorStyles(batch, n),
  };
  if (batch.frameRowIndex !== undefined) pathBatch.frameRowIndex = batch.frameRowIndex;
  if (batch.fillPaint !== undefined) pathBatch.fillPaint = batch.fillPaint;
  if (batch.strokePaint !== undefined) pathBatch.strokePaint = batch.strokePaint;
  if (batch.glow !== undefined) pathBatch.glow = batch.glow;
  return pathBatch;
}

/** The styles that each rect has of its own. */
function sectorStyles(
  { alpha, alphas, strokeWidth, strokeWidths, linetype, linetypeIndexes }: RectsBatch,
  length: number,
): Pick<PathsBatch, "alphas" | "linewidths" | "linetype" | "linetypeIndexes"> {
  return {
    ...(alphas && { alphas: Float32Array.from({ length }, (_, i) => alphas[i] ?? alpha) }),
    ...(strokeWidths && {
      linewidths: Float32Array.from({ length }, (_, i) => strokeWidths[i] ?? strokeWidth ?? 1),
    }),
    ...(linetype !== undefined && { linetype }),
    ...(linetypeIndexes && {
      linetypeIndexes: Uint8Array.from({ length }, (_, i) => linetypeIndexes[i] ?? 0),
    }),
  };
}

/** Write the outline of one rect, with the same number of samples on each edge. */
function writePolarRect(
  positions: Float32Array,
  start: number,
  batch: RectsBatch,
  index: number,
  projector: PanelCoordProjector,
  width: number,
  height: number,
): void {
  const o = index * 4;
  const x = batch.rects[o]!;
  const y = batch.rects[o + 1]!;
  const w = batch.rects[o + 2]!;
  const h = batch.rects[o + 3]!;
  const corners: Array<readonly [number, number]> = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
  let at = start * 2;
  for (let e = 0; e < 4; e++) {
    const [x0, y0] = corners[e]!;
    const [x1, y1] = corners[(e + 1) % 4]!;
    for (let s = 0; s < POLAR_RECT_EDGE_SAMPLES; s++) {
      const t = s / POLAR_RECT_EDGE_SAMPLES;
      const point = projectPoint(projector, width, height, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      positions[at++] = point[0];
      positions[at++] = point[1];
    }
  }
}
