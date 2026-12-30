/**
 * Errors and warnings for values that a temporal parser rejected. This code runs
 * only with an installed temporal runtime.
 */
import type { TemporalDecision } from "@ggts-sh/spec";
import { kindReducesFullValue } from "@ggts-sh/spec/temporal-core";

import type { PositionConversionContext } from "./temporal-position.js";
import type { PreflightOutputs } from "./temporal-preflight-fields.js";
import { temporalPreflightDocs } from "./temporal-preflight-shared.js";
import type { LayerBinding, PipelineWarning, ScaleDiagnostic } from "./types.js";
import { PipelineError } from "./types.js";

/** Report the values of a mapped field that the explicit parser of its axis rejected. */
export function reportFieldParseFailures(input: {
  axis: "x" | "y";
  field: string;
  conversion: PositionConversionContext;
  decision: TemporalDecision;
  outputs: PreflightOutputs;
}): void {
  const { axis, field, conversion, decision, outputs } = input;
  const sample = decision.failures?.[0];
  const message =
    `Temporal parser ${JSON.stringify(conversion.parser)} rejected ${decision.failedCount} value(s) in field "${field}".` +
    (sample === undefined
      ? ""
      : ` First failure at row ${sample.index}: ${JSON.stringify(sample.value)} (${sample.reason}).`);
  const evidence = {
    ...(decision.failures !== undefined && {
      values: decision.failures.map((failure) => failure.value),
    }),
    failedCount: decision.failedCount,
  };
  if (conversion.options.failurePolicy !== "censor") {
    throw new PipelineError("temporal-parse-failed", `/scales/${axis}/parse`, message, {
      code: "temporal-parse-failed",
      severity: "error",
      path: `/scales/${axis}/parse`,
      problem: `Temporal parsing failed for ${decision.failedCount} value(s).`,
      cause: message,
      fixes: [
        { description: "Correct the rejected values or choose the matching parser." },
        {
          description: "Censor rejected values explicitly.",
          portable: { scales: { [axis]: { parseFailure: "censor" } } },
        },
      ],
      evidence,
      documentationUrl: temporalPreflightDocs("temporal-parse-failed"),
    });
  }
  outputs.warnings.push({ code: "temporal-values-censored", message });
  outputs.diagnostics.push({
    code: "temporal-values-censored",
    severity: "warning",
    path: `/scales/${axis}/parse`,
    problem: `${decision.failedCount} temporal value(s) were censored.`,
    cause: message,
    fixes: [
      { description: "Correct the rejected values or choose the matching parser." },
      {
        description: "Use strict failure handling.",
        portable: { scales: { [axis]: { parseFailure: "error" } } },
      },
    ],
    evidence,
    documentationUrl: temporalPreflightDocs("temporal-values-censored"),
  });
}

type AnnotationAxis = "x" | "y";

function annotationPath(binding: LayerBinding, axis: AnnotationAxis): string {
  return `/layers/${binding.index}/params/${axis}intercept`;
}

function assertAutoAnnotationParsed(
  binding: LayerBinding,
  axis: AnnotationAxis,
  conversion: PositionConversionContext,
  inferredTemporalAxes: ReadonlySet<string>,
  decision: TemporalDecision,
): void {
  if (
    conversion.parser !== "auto" ||
    !inferredTemporalAxes.has(axis) ||
    decision.status === "temporal"
  )
    return;
  throw new PipelineError(
    "temporal-parse-failed",
    annotationPath(binding, axis),
    `The ${axis} axis is temporal, but the annotation intercept could not be parsed unambiguously. Set a concrete intercept format or force a band scale.`,
  );
}

function assertAnnotationKind(
  binding: LayerBinding,
  axis: AnnotationAxis,
  conversion: PositionConversionContext,
  decision: TemporalDecision,
): void {
  if (
    decision.kind === null ||
    conversion.requestedKind === undefined ||
    decision.kind === conversion.requestedKind ||
    (kindReducesFullValue(conversion.requestedKind) && decision.kind !== "time")
  )
    return;
  throw new PipelineError(
    "temporal-parse-failed",
    annotationPath(binding, axis),
    `The annotation parses as ${decision.kind}, not ${conversion.requestedKind}.`,
  );
}

function reportCensoredAnnotation(
  binding: LayerBinding,
  axis: AnnotationAxis,
  conversion: PositionConversionContext,
  decision: TemporalDecision,
  warnings: PipelineWarning[],
  diagnostics: ScaleDiagnostic[],
): boolean {
  if (
    conversion.parser === "auto" ||
    decision.failedCount === 0 ||
    conversion.options.failurePolicy !== "censor"
  )
    return false;
  const message = `Temporal parser ${JSON.stringify(conversion.parser)} censored ${decision.failedCount} annotation intercept value(s) in layer ${binding.index}.`;
  warnings.push({ code: "temporal-values-censored", message });
  diagnostics.push({
    code: "temporal-values-censored",
    severity: "warning",
    path: annotationPath(binding, axis),
    problem: `${decision.failedCount} temporal annotation value(s) were censored.`,
    cause: message,
    fixes: [{ description: "Correct the rejected annotation values." }],
    evidence: { failedCount: decision.failedCount },
    documentationUrl: temporalPreflightDocs("temporal-values-censored"),
  });
  return true;
}

function assertAnnotationTemporal(
  binding: LayerBinding,
  axis: AnnotationAxis,
  decision: TemporalDecision,
): void {
  if (decision.status === "temporal") return;
  const message = `The ${axis} scale requests temporal values, but ${axis}intercept in layer ${binding.index} could not be parsed strictly.`;
  throw new PipelineError("temporal-parse-failed", annotationPath(binding, axis), message, {
    code: "temporal-parse-failed",
    severity: "error",
    path: annotationPath(binding, axis),
    problem: "Temporal annotation parsing failed.",
    cause: message,
    fixes: [{ description: "Correct the annotation value or choose its parser." }],
    evidence: { values: decision.evidence, failedCount: decision.failedCount },
    documentationUrl: temporalPreflightDocs("temporal-parse-failed"),
  });
}

/** Report an annotation intercept that does not fit its temporal axis. */
export function reportAnnotationParse(input: {
  binding: LayerBinding;
  axis: AnnotationAxis;
  conversion: PositionConversionContext;
  inferredTemporalAxes: ReadonlySet<string>;
  decision: TemporalDecision;
  warnings: PipelineWarning[];
  diagnostics: ScaleDiagnostic[];
}): void {
  const { binding, axis, conversion, inferredTemporalAxes, decision, warnings, diagnostics } =
    input;
  assertAutoAnnotationParsed(binding, axis, conversion, inferredTemporalAxes, decision);
  assertAnnotationKind(binding, axis, conversion, decision);
  if (reportCensoredAnnotation(binding, axis, conversion, decision, warnings, diagnostics)) return;
  assertAnnotationTemporal(binding, axis, decision);
}
