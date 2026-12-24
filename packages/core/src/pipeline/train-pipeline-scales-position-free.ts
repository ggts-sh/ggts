/**
 * Per-panel free_x / free_y positional scale training.
 */
import type { PortableSpec, PositionScaleSpec } from "@ggts-sh/spec";

import type { PositionScale } from "../scales/train.js";

import { memoByParts } from "./panel-layout-facet-geometry.js";
import { collectAxisInputs } from "./scale-axis-collect.js";
import { trainAxis } from "./scale-axis-train.js";
import type { Advisory, LayerFrame, PipelineWarning, ScaleDiagnostic } from "./types.js";

const NEGATIVE_ZERO = {};

/** What a scale depends on, apart from the configuration that all panels share. */
function partsOf(scale: PositionScale): readonly unknown[] {
  const domain =
    scale.type === "band"
      ? scale.rawDomain
      : [scale.transform, ...scale.transformedDomain, ...scale.evidenceTransformedDomain];
  // A `Map` cannot tell -0 from 0.
  return [scale.type, ...domain.map((value) => (Object.is(value, -0) ? NEGATIVE_ZERO : value))];
}

/**
 * Gives `scale`, or the scale of an earlier panel with an equal domain. Panels that share a
 * scale also share the layout of its axis.
 */
function equalScales(fixed: PositionScale): (scale: PositionScale) => PositionScale {
  const once = memoByParts<PositionScale>();
  const reuse = (scale: PositionScale) => once(partsOf(scale), () => scale);
  reuse(fixed);
  return reuse;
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

  const reuseX = equalScales(fixedX);
  const reuseY = equalScales(fixedY);
  return Array.from({ length: panelCount }, (_, p) => {
    const scratch: Advisory[] = [];
    let px = fixedX;
    let py = fixedY;
    if (freeX) {
      const inputs = collectAxisInputs("x", panelFrames[p]!, scalesConfig.x?.type, scratch);
      const training = trainAxis("x", inputs, {
        ...scalesConfig.x,
        type: fixedX.type,
      } as PositionScaleSpec);
      warnings.push(...training.warnings);
      scaleDiagnostics.push(...training.scaleDiagnostics);
      px = reuseX(training.scale);
    }
    if (freeY) {
      const inputs = collectAxisInputs("y", panelFrames[p]!, scalesConfig.y?.type, scratch);
      const training = trainAxis("y", inputs, {
        ...scalesConfig.y,
        type: fixedY.type,
      } as PositionScaleSpec);
      warnings.push(...training.warnings);
      scaleDiagnostics.push(...training.scaleDiagnostics);
      py = reuseY(training.scale);
    }
    return { x: px, y: py };
  });
}
