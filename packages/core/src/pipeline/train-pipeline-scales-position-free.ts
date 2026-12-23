/**
 * Per-panel free_x / free_y positional scale training.
 */
import type { PortableSpec, PositionScaleSpec } from "@ggts-sh/spec";

import type { PositionScale } from "../scales/train.js";

import { collectAxisInputs } from "./scale-axis-collect.js";
import { trainAxis } from "./scale-axis-train.js";
import type { Advisory, LayerFrame, PipelineWarning, ScaleDiagnostic } from "./types.js";

/** What a scale depends on, apart from the configuration that all panels share. */
function domainOf(scale: PositionScale): readonly unknown[] {
  return scale.type === "band"
    ? scale.rawDomain
    : [scale.transform, ...scale.transformedDomain, ...scale.evidenceTransformedDomain];
}

/**
 * `scale`, or the scale of the panel before it when both have an equal domain. Panels that
 * share a scale also share the layout of its axis.
 */
function reuseEqualScale(scale: PositionScale, before: PositionScale): PositionScale {
  const [domain, other] = [domainOf(scale), domainOf(before)];
  return scale.type === before.type &&
    domain.length === other.length &&
    domain.every((value, index) => Object.is(value, other[index]))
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
      px = reuseEqualScale(training.scale, px);
    }
    if (freeY) {
      const inputs = collectAxisInputs("y", panelFrames[p]!, scalesConfig.y?.type, scratch);
      const training = trainAxis("y", inputs, {
        ...scalesConfig.y,
        type: fixedY.type,
      } as PositionScaleSpec);
      warnings.push(...training.warnings);
      scaleDiagnostics.push(...training.scaleDiagnostics);
      py = reuseEqualScale(training.scale, py);
    }
    return { x: px, y: py };
  });
}
