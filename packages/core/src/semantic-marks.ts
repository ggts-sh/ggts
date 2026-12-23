/** The marks of a chart with their row keys, shared by all sizes that have the same marks. */
import { localAnchor } from "./candidate-geometry.js";
import type { CandidateFacts } from "./candidate-store-types.js";
import { glyphExtentsFromBatch } from "./host-geometry.js";
import {
  anchorsFromCandidateKeys,
  collectCandidates,
  type CandidateLookup,
  type PresentationAnchor,
} from "./host-selection.js";
import type { Scene } from "./scene.js";
import { createSharedKeyTest } from "./shared-keys.js";

/** It has no place, because the place depends on the size of the chart. */
export type SemanticMark = Pick<
  CandidateFacts,
  | "id"
  | "layerIndex"
  | "batchIndex"
  | "primitiveIndex"
  | "panelId"
  | "kind"
  | "xValue"
  | "yValue"
> & { readonly keys: readonly PropertyKey[] };

export function collectSemanticMarks(
  candidates: CandidateLookup<CandidateFacts>,
  keysOf: (candidate: CandidateFacts) => readonly PropertyKey[],
): SemanticMark[] {
  return collectCandidates(candidates, (candidate) => ({
    id: candidate.id,
    layerIndex: candidate.layerIndex,
    batchIndex: candidate.batchIndex,
    primitiveIndex: candidate.primitiveIndex,
    panelId: candidate.panelId,
    kind: candidate.kind,
    xValue: candidate.xValue,
    yValue: candidate.yValue,
    keys: keysOf(candidate),
  }));
}

/** The anchors of the marks with a selected key, at their places in `scene`. */
export function anchorsOfMarks(
  scene: Pick<Scene, "batches" | "panels">,
  marks: readonly SemanticMark[],
  selectedKeys: readonly PropertyKey[],
): PresentationAnchor[] {
  if (selectedKeys.length === 0) return [];
  const isSelected = createSharedKeyTest(new Set(selectedKeys));
  const placed = marks
    .filter((mark) => isSelected(mark.keys))
    .map(({ batchIndex, primitiveIndex, kind, keys }) => {
      const batch = scene.batches[batchIndex]!;
      const panel = scene.panels[batch.panelIndex]!;
      const [x, y] = localAnchor(batch, primitiveIndex);
      return {
        // The candidate store keeps places as 32-bit numbers.
        x: Math.fround(panel.x + x),
        y: Math.fround(panel.y + y),
        kind,
        keys,
        ...(batch.kind === "glyphs" && glyphExtentsFromBatch(batch, primitiveIndex)),
      };
    });
  return anchorsFromCandidateKeys(placed, selectedKeys);
}
