import { pathRange } from "../../../src/candidate-geometry.ts";
import { createHitGeometry } from "../../../src/candidate-hit-geometry.ts";
import { buildCandidateStore } from "../../../src/candidate-store.ts";
import { buildCandidateTable } from "../../../src/candidate-store-indexes.ts";
import type { PathsBatch, Scene } from "../../../src/scene.ts";
import { scene } from "../fixtures.ts";

/** Closed band: upper ascending, lower descending — same layout as geom_area. */
export function stackedAreaScene(groups: number, rows: number, panelW = 200, panelH = 120): Scene {
  const pathOffsets = [0];
  const positions: number[] = [];
  const rowIndex: number[] = [];
  const fills: null[] = [];
  let v = 0;
  for (let g = 0; g < groups; g++) {
    for (let i = 0; i < rows; i++) {
      const x = rows === 1 ? panelW / 2 : (i / (rows - 1)) * panelW;
      const yTop = 15 + g * 6 + Math.sin(i / 7) * 4;
      positions.push(x, yTop);
      rowIndex.push(g * rows + i);
      v++;
    }
    for (let i = rows - 1; i >= 0; i--) {
      const x = rows === 1 ? panelW / 2 : (i / (rows - 1)) * panelW;
      const yBot = panelH - 10 - g * 2;
      positions.push(x, yBot);
      rowIndex.push(g * rows + i);
      v++;
    }
    pathOffsets.push(v);
    fills.push(null);
  }
  const plot = scene();
  plot.width = panelW;
  plot.height = panelH;
  plot.panels = [
    {
      id: "panel:all",
      x: 0,
      y: 0,
      width: panelW,
      height: panelH,
      strip: "",
      axisX: [],
      axisY: [],
      grid: { x: [], y: [] },
    },
  ];
  plot.batches = [
    {
      kind: "paths",
      layerIndex: 0,
      panelIndex: 0,
      positions: new Float32Array(positions),
      rowIndex: new Uint32Array(rowIndex),
      pathOffsets: new Uint32Array(pathOffsets),
      fills,
      strokes: fills.map(() => null),
      closed: true,
      linewidth: 0,
      alpha: 1,
      curve: "linear",
    } satisfies PathsBatch,
  ];
  return plot;
}

/** Independent hitTest oracle: topmost containing subpath, then nearest anchor. */
export function oracleHitId(plot: Scene, px: number, py: number): number | null {
  const table = buildCandidateTable(plot, { hitTolerance: 3 });
  const hit = createHitGeometry(table);
  const probe = hit.probePoint(px, py);
  let best = -1;
  let bestBatch = -1;
  let bestPathStart = -1;
  let bestDistance = Infinity;
  let bestPrimitive = Infinity;
  for (let id = 0; id < table.n; id++) {
    const batchIndex = table.batchIds[id]!;
    const batch = plot.batches[batchIndex]!;
    if (batch.kind !== "paths" || batch.fills === undefined) continue;
    const distance = probe.distance(id);
    if (distance === null) continue;
    const primitive = table.primitiveIds[id]!;
    const range = pathRange(batch, primitive);
    const pathStart = range?.[0] ?? -1;
    const sameBatch = batchIndex === bestBatch;
    const improves =
      batchIndex > bestBatch ||
      (sameBatch &&
        (pathStart > bestPathStart ||
          (pathStart === bestPathStart &&
            (distance < bestDistance ||
              (distance === bestDistance && primitive < bestPrimitive)))));
    if (improves) {
      best = id;
      bestBatch = batchIndex;
      bestPathStart = pathStart;
      bestDistance = distance;
      bestPrimitive = primitive;
    }
  }
  return best < 0 ? null : best;
}

/** Independent nearest-x oracle over every candidate (axis distance then orth). */
export function oracleNearestX(
  plot: Scene,
  px: number,
  py: number,
  maxDistance: number,
): number | null {
  const store = buildCandidateStore(plot, { hitTolerance: 3 });
  let best = -1;
  let bestDistance = Infinity;
  let bestOrth = Infinity;
  for (let id = 0; id < store.size; id++) {
    const distance = Math.abs(store.x[id]! - px);
    if (distance > maxDistance) continue;
    const orth = Math.abs(store.y[id]! - py);
    if (distance < bestDistance || (distance === bestDistance && orth < bestOrth)) {
      best = id;
      bestDistance = distance;
      bestOrth = orth;
    }
  }
  return best < 0 ? null : best;
}
