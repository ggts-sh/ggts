/**
 * Optional boxplot/violin dodge position hook registered by `registerBoxplot()`
 * and `registerViolin()`.
 *
 * Keeps `position-boxplot.ts` out of lean bundles that do not use boxplots or violins.
 */
import type { LayerFrame } from "./types.js";

export type BoxplotPositionHook = (frame: LayerFrame) => boolean;

let boxplotPositionHook: BoxplotPositionHook | null = null;

export function registerBoxplotPosition(hook: BoxplotPositionHook): void {
  boxplotPositionHook = hook;
}

export function getBoxplotPositionHook(): BoxplotPositionHook | null {
  return boxplotPositionHook;
}
