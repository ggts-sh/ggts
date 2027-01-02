/**
 * Boxplot dodge position adjustment (panel-local slots).
 */
import { applyFrameDodge, positionSlotKeys } from "./position-dodge.js";
import type { LayerFrame } from "./types.js";

/** Apply boxplot/violin dodge. Returns true when handled (including no-op cases). */
export function applyBoxplotPosition(frame: LayerFrame): boolean {
  const geom = frame.binding.layer.geom;
  if (geom !== "boxplot" && geom !== "violin") return false;
  const layer = frame.binding.layer;
  if ((layer.position ?? "dodge") !== "dodge" || frame.xValues === null) return true;
  applyFrameDodge(frame, positionSlotKeys(frame)!);
  return true;
}
