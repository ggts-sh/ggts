/**
 * Shared test helpers for dodge group ordering regression tests (#2385).
 */
import type { RenderModel } from "../src/pipeline/types.ts";
import type { PathsBatch, RectsBatch } from "../src/scene.ts";

export const size = { width: 640, height: 400 };
export const flippedColRows = [
  { x: "A", group: "m", y: 3 },
  { x: "A", group: "f", y: 2 },
  { x: "B", group: "f", y: 2 },
  { x: "B", group: "m", y: 3 },
];

export function rectBatch(model: RenderModel): RectsBatch {
  return model.scene.batches.find((b) => b.kind === "rects") as RectsBatch;
}

function pathBatch(model: RenderModel): PathsBatch {
  return model.scene.batches.find((b) => b.kind === "paths") as PathsBatch;
}

export function ordinalFillColors(model: RenderModel, keys: readonly string[]): string[] {
  const fillScale = model.scales.fill;
  if (fillScale?.kind !== "ordinal") throw new Error("expected ordinal fill scale");
  return keys.map((key) => fillScale.scale.colorOf(key)!);
}

export function rectsLeftToRight(
  batch: RectsBatch,
): { x: number; w: number; h: number; fill: string }[] {
  return Array.from({ length: batch.rects.length / 4 }, (_, i) => ({
    x: batch.rects[i * 4]!,
    w: batch.rects[i * 4 + 2]!,
    h: batch.rects[i * 4 + 3]!,
    fill: batch.fills?.[i] ?? "",
  })).toSorted((a, b) => a.x - b.x);
}

/** Bucket mark centers by nearest x-band category, ordered left to right. */
function bucketByCategory<T>(
  model: RenderModel,
  items: readonly { x: number; value: T }[],
): Map<string, T[]> {
  const xScale = model.scales.x;
  if (xScale.type !== "band") throw new Error("expected band x scale");
  const panel = model.scene.panels[0]!;
  const groups = new Map<string, { x: number; value: T }[]>();
  for (const item of items) {
    let best = "";
    let bestDist = Number.POSITIVE_INFINITY;
    for (const category of xScale.domain) {
      const tc = xScale.normalize(category);
      if (tc === undefined) continue;
      const dist = Math.abs(item.x - tc * panel.width);
      if (dist < bestDist) {
        bestDist = dist;
        best = category;
      }
    }
    const bucket = groups.get(best);
    if (bucket === undefined) groups.set(best, [item]);
    else bucket.push(item);
  }
  const result = new Map<string, T[]>();
  for (const [category, bucket] of groups) {
    result.set(
      category,
      bucket.toSorted((a, b) => a.x - b.x).map((entry) => entry.value),
    );
  }
  return result;
}

export function rectFillsByCategory(model: RenderModel): Map<string, string[]> {
  const batch = rectBatch(model);
  return bucketByCategory(
    model,
    Array.from({ length: batch.rects.length / 4 }, (_, i) => ({
      x: batch.rects[i * 4]! + batch.rects[i * 4 + 2]! / 2,
      value: batch.fills?.[i] ?? "",
    })),
  );
}

export function rectMetricsByCategory(model: RenderModel): Map<string, { w: number; h: number }[]> {
  const batch = rectBatch(model);
  return bucketByCategory(
    model,
    Array.from({ length: batch.rects.length / 4 }, (_, i) => ({
      x: batch.rects[i * 4]! + batch.rects[i * 4 + 2]! / 2,
      value: { w: batch.rects[i * 4 + 2]!, h: batch.rects[i * 4 + 3]! },
    })),
  );
}

export function violinPaintsByCategory(
  model: RenderModel,
  channel: "fills" | "strokes" = "fills",
): Map<string, string[]> {
  const batch = pathBatch(model);
  const paints = channel === "fills" ? batch.fills : batch.strokes;
  return bucketByCategory(
    model,
    Array.from({ length: batch.pathOffsets.length - 1 }, (_, i) => {
      const start = batch.pathOffsets[i]!;
      const end = batch.pathOffsets[i + 1]!;
      let sumX = 0;
      for (let v = start; v < end; v++) sumX += batch.positions[v * 2]!;
      return { x: sumX / (end - start), value: paints?.[i] ?? "" };
    }),
  );
}
