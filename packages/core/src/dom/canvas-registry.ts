/// <reference lib="dom" />
/**
 * Zero-dependency registry for the active canvas stratum painter.
 * Hosts read `getCanvasPainter()` synchronously and dynamically import
 * `@ggts-sh/core/canvas` only when a canvas stratum mounts and no painter
 * is registered yet.
 */
import type { BatchInteractionMask } from "../interaction-mask.js";
import type { GeometryBatch, Scene } from "../scene.js";

export type CanvasPainter = (
  canvas: HTMLCanvasElement,
  scene: Scene,
  batches: readonly GeometryBatch[],
  masks: readonly (BatchInteractionMask | null)[],
  repaint?: boolean,
) => boolean;

let activePainter: CanvasPainter | null = null;

/** Register the canvas stratum painter, or pass `null` to clear it. */
export function registerCanvasPainter(fn: CanvasPainter | null): void {
  activePainter = fn;
}

/** Return the registered canvas stratum painter, or `null` when unloaded. */
export function getCanvasPainter(): CanvasPainter | null {
  return activePainter;
}
