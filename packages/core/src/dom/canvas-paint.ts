/// <reference lib="dom" />
/**
 * Paint of one canvas stratum for a host. The last paint of each canvas is kept: an equal picture
 * is not drawn again, and a new focus of a few marks draws only the region around those marks.
 */
import type { BatchInteractionMask } from "../interaction-mask.js";
import type { GeometryBatch, PointsBatch, Scene } from "../scene.js";
import { cssColorResolver, sizeCanvasForDpr } from "./canvas-dom.js";
import { batchPrimitiveCount, type PrimitiveFocusMask } from "./canvas-marks.js";
import { registerCanvasPainter } from "./canvas-registry.js";
import { drawStratum } from "./canvas.js";

type Masks = readonly (BatchInteractionMask | null)[];
type Paint = {
  readonly scene: Scene;
  readonly batches: readonly GeometryBatch[];
  readonly ratio: number;
  readonly masks: Masks;
};
/** Left, top, right, bottom. */
type Box = readonly [number, number, number, number];

const paints = new WeakMap<HTMLCanvasElement, Paint>();
/** Marks that touch the region are drawn whole, because a cut changes the pixels at their edge. */
const MARGIN = 16;
/** WebKit draws a smaller canvas in another way, with other pixels at the edge of each mark. */
const MIN_SIDE = 256;

/** No shape reaches farther than 1.25 times its size, or half the thinnest outline. */
function pointReach(batch: PointsBatch, index: number): number {
  return (batch.sizes?.[index] ?? batch.size) * 1.25 + 0.5;
}

function markBox(batch: GeometryBatch, index: number): Box | null {
  if (batch.kind === "points") {
    const reach = pointReach(batch, index);
    const x = batch.positions[index * 2]!;
    const y = batch.positions[index * 2 + 1]!;
    return [x - reach, y - reach, x + reach, y + reach];
  }
  if (batch.kind !== "rects") return null;
  const [x, y, width, height] = batch.rects.subarray(index * 4, index * 4 + 4);
  const reach = (batch.strokeWidths?.[index] ?? batch.strokeWidth ?? 1) / 2;
  return [
    Math.min(x!, x! + width!) - reach,
    Math.min(y!, y! + height!) - reach,
    Math.max(x!, x! + width!) + reach,
    Math.max(y!, y! + height!) + reach,
  ];
}

/** The box around all marks whose focus differs, or null to draw the whole stratum. */
function changedBox(last: Paint, next: Paint): Box | null {
  const { scene, batches } = next;
  if (
    last.scene !== scene ||
    last.ratio !== next.ratio ||
    last.masks.length !== next.masks.length ||
    last.batches.length !== batches.length
  )
    return null;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [b, batch] of batches.entries()) {
    if (last.batches[b] !== batch) return null;
    const before = last.masks[b] ?? null;
    const after = next.masks[b] ?? null;
    if (before === after) continue;
    if (before === null || after === null) return null;
    const panel = scene.panels[batch.panelIndex];
    if (panel === undefined) continue; // Not drawn.
    for (let j = 0; j < batchPrimitiveCount(batch); j++) {
      if (before.isFocused(j) === after.isFocused(j)) continue;
      const box = markBox(batch, j);
      if (box === null) return null;
      // A mark without a place is not drawn.
      if (Number.isNaN(box[0] + box[1] + box[2] + box[3])) continue;
      left = Math.min(left, box[0] + panel.x);
      top = Math.min(top, box[1] + panel.y);
      right = Math.max(right, box[2] + panel.x);
      bottom = Math.max(bottom, box[3] + panel.y);
    }
  }
  // A line reaches out of each region, and WebKit draws a line that is cut in another way.
  const lines = batches.some(({ kind }) => kind === "paths" || kind === "segments");
  return lines && right > left ? null : [left, top, right, bottom];
}

/**
 * `mask` without the muted points outside a region. Muted marks are translucent, so each one is
 * drawn alone and the others look the same without it. Other kinds are as fast to draw as to test.
 */
function maskInside(
  batch: GeometryBatch,
  mask: BatchInteractionMask,
  { panels, theme }: Scene,
  [left, top, right, bottom]: Box,
): PrimitiveFocusMask {
  const panel = panels[batch.panelIndex];
  if (batch.kind !== "points" || panel === undefined || theme.interactionMuted >= 1) return mask;
  const outside = (j: number) => {
    const reach = pointReach(batch, j);
    const x = batch.positions[j * 2]! + panel.x;
    const y = batch.positions[j * 2 + 1]! + panel.y;
    return x + reach < left || x - reach > right || y + reach < top || y - reach > bottom;
  };
  return { ...mask, isFocused: (j) => mask.isFocused(j) || (outside(j) ? null : false) };
}

/** Draws one region again. Returns false when it is large, or without a second canvas. */
function paintRegion(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  { scene, batches, ratio, masks }: Paint,
  box: Box,
): boolean {
  // Whole device pixels, inside the canvas.
  const left = Math.max(0, Math.floor(box[0] * ratio) - 1);
  const top = Math.max(0, Math.floor(box[1] * ratio) - 1);
  const width = Math.min(canvas.width, Math.ceil(box[2] * ratio) + 1) - left;
  const height = Math.min(canvas.height, Math.ceil(box[3] * ratio) + 1) - top;
  if (width <= 0 || height <= 0) return true;
  if (width * height * 2 > canvas.width * canvas.height) return false;
  const margin = Math.ceil(MARGIN * ratio);
  // The browser skips each mark outside this small canvas.
  const layer = canvas.ownerDocument.createElement("canvas");
  layer.width = Math.max(width + 2 * margin, Math.min(MIN_SIDE, canvas.width));
  layer.height = Math.max(height + 2 * margin, Math.min(MIN_SIDE, canvas.height));
  const layerCtx = layer.getContext("2d");
  if (layerCtx === null) return false;
  layerCtx.setTransform(ratio, 0, 0, ratio, margin - left, margin - top);
  const [x, y] = [(left - margin) / ratio, (top - margin) / ratio];
  const inside: Box = [x, y, x + layer.width / ratio, y + layer.height / ratio];
  drawStratum(layerCtx, scene, batches, cssColorResolver(canvas), {
    focusMasks: masks.map((mask, b) => mask && maskInside(batches[b]!, mask, scene, inside)),
  });
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(left, top, width, height);
  ctx.drawImage(layer, margin, margin, width, height, left, top, width, height);
  ctx.restore();
  return true;
}

/**
 * Size a canvas for the device and draw its batches, if the picture differs from its last paint.
 * `masks` aligns with `batches`. `repaint` draws all marks again, for example in new theme colors.
 * Returns false without a 2d context.
 */
export function paintStratum(
  canvas: HTMLCanvasElement,
  scene: Scene,
  batches: readonly GeometryBatch[],
  masks: Masks,
  repaint = false,
): boolean {
  const ctx = canvas.getContext("2d");
  if (ctx === null) return false;
  const last = repaint ? undefined : paints.get(canvas);
  const next: Paint = { scene, batches, ratio: window.devicePixelRatio || 1, masks };
  const box = last === undefined ? null : changedBox(last, next);
  if (box === null || !paintRegion(canvas, ctx, next, box)) {
    sizeCanvasForDpr(canvas, ctx, scene.width, scene.height, next.ratio);
    drawStratum(
      ctx,
      scene,
      batches,
      cssColorResolver(canvas),
      masks.some((mask) => mask !== null) ? { focusMasks: masks } : undefined,
    );
  }
  paints.set(canvas, next);
  return true;
}

/** Register `paintStratum` synchronously so canvas strata paint on the first frame. */
export function registerCanvas(): void {
  registerCanvasPainter(paintStratum);
}
