/** Temporal preflight for rowless annotation intercepts. */
import { getTemporalRuntime } from "../temporal-runtime.js";
import { requireTemporalSupport } from "../temporal-support-registry.js";

import type { CellValue } from "../table.js";

import type { PositionConversionContext } from "./temporal-position.js";
import type { LayerBinding, PipelineWarning, ScaleDiagnostic } from "./types.js";

function preflightTemporalAnnotationAxis(input: {
  binding: LayerBinding;
  axis: "x" | "y";
  warnings: PipelineWarning[];
  diagnostics: ScaleDiagnostic[];
  inferredTemporalAxes: ReadonlySet<string>;
}): void {
  const { binding, axis, warnings, diagnostics, inferredTemporalAxes } = input;
  const params = binding.layer.params as
    | { xintercept?: CellValue | CellValue[]; yintercept?: CellValue | CellValue[] }
    | undefined;
  const raw = axis === "x" ? params?.xintercept : params?.yintercept;
  if (raw === undefined) return;
  const values = Array.isArray(raw) ? raw : [raw];
  const conversion = axis === "x" ? binding.xConversion : binding.yConversion;
  if (
    conversion.forcedDiscrete ||
    (!conversion.requestedTime && conversion.parser === "auto" && !inferredTemporalAxes.has(axis))
  )
    return;
  // Annotation numbers are already-semantic epoch milliseconds. Source
  // epoch-unit parsing happens earlier for mapped columns/domains/breaks.
  const sourceValues = values.filter(
    (value) => typeof value !== "number" || !Number.isFinite(value),
  );
  if (sourceValues.length === 0) return;
  const runtime = getTemporalRuntime();
  // Lean builds without temporal install cannot preflight annotation
  // strings; full package installs the runtime for time scales.
  if (runtime === null) return;
  const decision = runtime.parseColumn(
    sourceValues,
    conversion.parser,
    conversion.options,
  ).decision;
  requireTemporalSupport().reportAnnotationParse({
    binding,
    axis,
    conversion,
    inferredTemporalAxes,
    decision,
    warnings,
    diagnostics,
  });
}

export function preflightTemporalAnnotations(input: {
  bindings: readonly LayerBinding[];
  warnings: PipelineWarning[];
  diagnostics: ScaleDiagnostic[];
  xConversion: PositionConversionContext;
  yConversion: PositionConversionContext;
  inferredTemporalAxes: ReadonlySet<string>;
}): void {
  const { bindings, warnings, diagnostics, xConversion, yConversion, inferredTemporalAxes } = input;
  for (const binding of bindings) {
    if (binding.xField === null) binding.xConversion = xConversion;
    if (binding.yField === null) binding.yConversion = yConversion;
    for (const axis of ["x", "y"] as const) {
      preflightTemporalAnnotationAxis({
        binding,
        axis,
        warnings,
        diagnostics,
        inferredTemporalAxes,
      });
    }
  }
}
