/**
 * TypeBox-free structural gates that always ran after schema shape success in
 * validate(). Kept on the render path so pipeline/assemble drop only the
 * Compile(PlotSpecSchema) tier, not color-scheme / binned-style / guide /
 * coord-facet checks.
 */
import { SpecValidationError, type SpecError } from "./errors.js";
import type { PositionScaleSpec } from "./schema.js";
import {
  coordFacetStructuralErrors,
  facetSpaceStructuralErrors,
} from "./validate-structure-facet.js";
import {
  colorScaleStructuralErrors,
  guideStructuralErrors,
  positionLabelsStructuralErrors,
} from "./validate-structure-scales.js";
import { binnedStyleScaleStructuralErrors } from "./validate-structure-style-bins.js";

const NON_TIME_TYPES_WITH_TEMPORAL_GUIDES = new Set(["band", "linear", "log"]);

/**
 * Temporal break/label options on an explicit non-time scale.
 * Shared by agent `validate()` and the TypeBox-free render gate.
 */
export function temporalGuideTypeMismatchError(
  scales: Record<string, unknown> | undefined,
  axis: "x" | "y",
): SpecError | null {
  const config = scales?.[axis] as PositionScaleSpec | undefined;
  const hasGuideTemporalOption =
    config?.dateBreaks !== undefined ||
    config?.dateMinorBreaks !== undefined ||
    config?.dateLabels !== undefined ||
    (config?.type === "band" && config.locale !== undefined) ||
    config?.weekStart !== undefined;
  if (
    !hasGuideTemporalOption ||
    config?.type === undefined ||
    !NON_TIME_TYPES_WITH_TEMPORAL_GUIDES.has(config.type)
  ) {
    return null;
  }
  return {
    code: "scale-type-mismatch",
    path: `/scales/${axis}`,
    message: `scales.${axis} uses temporal break or label options with explicit type "${config.type}".`,
    fix: {
      description: 'Use type "time", a date/datetime scale helper, or remove the temporal option.',
    },
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Unconditional structural diagnostics from validate() (pre tier-2 options).
 * Safe to call without TypeBox / schema-declarations.
 */
export function structuralGateErrors(input: unknown): SpecError[] {
  if (!isRecord(input)) return [];
  const errors: SpecError[] = [];
  if (isRecord(input["scales"])) {
    errors.push(
      ...colorScaleStructuralErrors(input["scales"]),
      ...binnedStyleScaleStructuralErrors(input["scales"]),
      ...positionLabelsStructuralErrors(input["scales"]),
    );
  }
  const guides = isRecord(input["guides"]) ? input["guides"] : {};
  const scales = isRecord(input["scales"]) ? input["scales"] : undefined;
  errors.push(
    ...guideStructuralErrors(guides, scales),
    ...coordFacetStructuralErrors(input),
    ...facetSpaceStructuralErrors(input),
  );
  return errors;
}

/** Throw SpecValidationError when structuralGateErrors is non-empty. */
export function assertStructuralGate(input: unknown): void {
  const errors = structuralGateErrors(input);
  if (errors.length > 0) throw new SpecValidationError(errors);
}
