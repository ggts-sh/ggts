/**
 * Per-panel free_x / free_y positional scale training.
 */
import type { PortableSpec, PositionScaleSpec } from "@ggts-sh/spec";

import type { PositionScale } from "../scales/train.js";

import { collectAxisInputs } from "./scale-axis-collect.js";
import { trainAxis } from "./scale-axis-train.js";
import type { Advisory, LayerFrame, PipelineWarning, ScaleDiagnostic } from "./types.js";

/**
 * `scale`, or the scale of the panel before it when both have the same categories in the
 * same order. Panels that share a scale also share the layout of its axis.
 */
function reuseEqualBand(scale: PositionScale, before: PositionScale): PositionScale {
  if (scale.type !== "band" || before.type !== "band") return scale;
  const { rawDomain } = before;
  return scale.rawDomain.length === rawDomain.length &&
    scale.rawDomain.every((value, index) => Object.is(value, rawDomain[index]))
    ? before
    : scale;
}

export function trainFreePanelScales(input: {
  scalesConfig: NonNullable<PortableSpec["scales"]>;
  panelFrames: readonly (readonly LayerFrame[])[];
  panelCount: number;
  freeX: boolean;
  freeY: boolean;
  fixedX: PositionScale;
  fixedY: PositionScale;
  warnings: PipelineWarning[];
  scaleDiagnostics: ScaleDiagnostic[];
}): { x: PositionScale; y: PositionScale }[] {
  const {
    scalesConfig,
    panelFrames,
    panelCount,
    freeX,
    freeY,
    fixedX,
    fixedY,
    warnings,
    scaleDiagnostics,
  } = input;

  let px = fixedX;
  let py = fixedY;
  return Array.from({ length: panelCount }, (_, p) => {
    const scratch: Advisory[] = [];
    if (freeX) {
      const inputs = collectAxisInputs("x", panelFrames[p]!, scalesConfig.x?.type, scratch);
      const training = trainAxis("x", inputs, {
        ...scalesConfig.x,
        type: fixedX.type,
      } as PositionScaleSpec);
      warnings.push(...training.warnings);
      scaleDiagnostics.push(...training.scaleDiagnostics);
      px = reuseEqualBand(training.scale, px);
    }
    if (freeY) {
      const inputs = collectAxisInputs("y", panelFrames[p]!, scalesConfig.y?.type, scratch);
      const training = trainAxis("y", inputs, {
        ...scalesConfig.y,
        type: fixedY.type,
      } as PositionScaleSpec);
      warnings.push(...training.warnings);
      scaleDiagnostics.push(...training.scaleDiagnostics);
      py = reuseEqualBand(training.scale, py);
    }
    return { x: px, y: py };
  });
}
