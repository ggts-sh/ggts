import type { CellValue } from "../table.js";
import { stackOrFillInspectY } from "./candidate-construction/datum-values.js";
import type { FinalizedLayerFrame } from "./types.js";
import type { Scene } from "../scene.js";

export function sourceBackedRewritesInspectY(frame: FinalizedLayerFrame | undefined): boolean {
  if (frame === undefined) return false;
  const geom = frame.binding.layer.geom;
  if (geom !== "bar" && geom !== "col") return false;
  const position = frame.binding.layer.position ?? "identity";
  return (position === "stack" || position === "fill") && frame.binding.yTransform === undefined;
}

export function sourceBackedInspectY(
  panelFrames: readonly (readonly FinalizedLayerFrame[])[],
  scene: Scene,
  facts: {
    panelIndex: number;
    layerIndex: number;
    batchIndex: number;
    primitiveIndex: number;
  },
  fallback: CellValue,
): CellValue {
  const batch = scene.batches[facts.batchIndex];
  const frame = panelFrames[facts.panelIndex]?.[facts.layerIndex];
  if (frame === undefined || !sourceBackedRewritesInspectY(frame)) return fallback;
  // If the emitter dropped bars, the batch carries the frame rows of the bars that it kept,
  // also as the paths of a polar projection. Otherwise the primitive is the row.
  const { primitiveIndex } = facts;
  const kept =
    batch?.kind === "rects" || batch?.kind === "paths"
      ? batch.frameRowIndex?.[primitiveIndex]
      : undefined;
  return stackOrFillInspectY(
    frame,
    kept ?? Math.min(primitiveIndex, Math.max(0, frame.n - 1)),
    fallback,
  );
}
