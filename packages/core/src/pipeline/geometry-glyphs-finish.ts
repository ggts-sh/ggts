/** Repel and overlap checks for the projected text and label glyphs of one panel. */
import type { GeometryBatch, GlyphsBatch } from "../scene.js";

import { getRepelRuntime } from "./position-repel-registry.js";
import { checkTextLabelOverlap } from "./text-label-overlap.js";
import { PipelineError, type LayerFrame, type PipelineWarning } from "./types.js";

function applyRepelPosition(
  batch: GlyphsBatch,
  frame: LayerFrame,
  panel: { width: number; height: number },
): void {
  const runtime = getRepelRuntime();
  if (runtime === null) {
    throw new PipelineError(
      "unsupported-param",
      `/layers/${frame.binding.index}/position`,
      'Position "repel" is not registered in this build. Call registerRepel() or registerAll().',
    );
  }
  const layer = frame.binding.layer;
  if (layer.geom !== "text" && layer.geom !== "label") return;
  runtime.repelGlyphs(
    batch,
    layer.positionParams ?? {},
    panel.width,
    panel.height,
    layer.geom === "label",
  );
}

export function finishGlyphs(
  batches: GeometryBatch[],
  frame: LayerFrame,
  panel: { width: number; height: number; clip: boolean },
  warnings: PipelineWarning[],
): GeometryBatch[] {
  const layer = frame.binding.layer;
  if (layer.geom !== "text" && layer.geom !== "label") return batches;
  for (const batch of batches) {
    if (batch.kind !== "glyphs") continue;
    if (layer.position === "repel") applyRepelPosition(batch, frame, panel);
    checkTextLabelOverlap(
      batch,
      {
        withBox: layer.geom === "label",
        checkOverlap: layer.params?.checkOverlap === true,
        ...panel,
      },
      warnings,
    );
  }
  return batches;
}
