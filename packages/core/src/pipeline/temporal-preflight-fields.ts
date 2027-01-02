/** Temporal preflight for mapped field columns (parse, infer, mutate binding conversions). */
import { TEMPORAL_PARSER_NAMES } from "@ggts-sh/spec/internal";
import {
  type PositionScaleSpec,
  type TemporalDecision,
  type TemporalParserName,
} from "@ggts-sh/spec";
import { kindReducesFullValue } from "@ggts-sh/spec/temporal-core";

import type { CellValue, ColumnTable } from "../table.js";
import { getTemporalRuntime } from "../temporal-runtime.js";
import { requireTemporalSupport } from "../temporal-support-registry.js";

import type { PositionConversionContext } from "./temporal-position.js";
import {
  assertTemporalConfiguration,
  positionConversionKey,
  temporalPreflightDocs,
} from "./temporal-preflight-shared.js";
import type {
  Advisory,
  LayerBinding,
  PipelineWarning,
  ScaleDecision,
  ScaleDiagnostic,
} from "./types.js";
import { PipelineError } from "./types.js";

/**
 * Time-of-day scales (#831) accept portable seconds-since-midnight numbers and
 * Date values (UTC clock portion) without requiring string temporal parse.
 */
function columnAcceptsTimeOfDay(table: ColumnTable, field: string): boolean {
  const raw = table.column(field);
  let saw = false;
  for (const value of raw) {
    if (value === null || value === undefined) continue;
    if (typeof value === "number" && Number.isFinite(value)) {
      saw = true;
      continue;
    }
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      saw = true;
      continue;
    }
    return false;
  }
  return saw;
}

type Axis = "x" | "y";

export interface PreflightOutputs {
  warnings: PipelineWarning[];
  advisories: Advisory[];
  decisions: ScaleDecision[];
  diagnostics: ScaleDiagnostic[];
}

function axisFields(binding: LayerBinding, axis: Axis): (string | null)[] {
  const isSegment = binding.layer.geom === "segment";
  if (axis === "y") {
    return [
      binding.yField,
      binding.yminField,
      binding.ymaxField,
      ...(isSegment ? [binding.yendField] : []),
    ];
  }
  // xmin/xmax are only consumed by rect/ribbon (frame-identity gates the same
  // way). Preflighting them on other geoms rejects unused non-temporal bounds.
  const consumesBounds = binding.layer.geom === "rect" || binding.layer.geom === "ribbon";
  return [
    binding.xField,
    ...(consumesBounds ? [binding.xminField, binding.xmaxField] : []),
    ...(isSegment ? [binding.xendField] : []),
  ];
}

function assertRequestedTemporal(input: {
  table: ColumnTable;
  axis: Axis;
  field: string;
  conversion: PositionConversionContext;
  decision: TemporalDecision;
}): void {
  const { table, axis, field, conversion, decision } = input;
  const acceptsCyclicalValue =
    kindReducesFullValue(conversion.requestedKind) && columnAcceptsTimeOfDay(table, field);
  if (!conversion.requestedTime || decision.status === "temporal" || acceptsCyclicalValue) return;
  const candidates =
    decision.candidates.length > 0 ? ` Candidates: ${decision.candidates.join(", ")}.` : "";
  const message = `The ${axis} scale requests temporal values, but field "${field}" could not be parsed strictly.${candidates} Set scales.${axis}.parse explicitly or use type: "band".`;
  throw new PipelineError("temporal-parse-failed", `/scales/${axis}/parse`, message, {
    code: "temporal-parse-failed",
    severity: "error",
    path: `/scales/${axis}/parse`,
    problem: `Field "${field}" could not satisfy the requested temporal scale.`,
    cause: message,
    fixes: [
      {
        description: "Choose an explicit temporal parser.",
        portable: { scales: { [axis]: { type: "time", parse: "dmy" } } },
      },
      {
        description: "Keep the field discrete.",
        portable: { scales: { [axis]: { type: "band" } } },
      },
    ],
    evidence: { values: decision.evidence, candidates: decision.candidates },
    documentationUrl: temporalPreflightDocs("temporal-parse-failed"),
  });
}

function assertTemporalKind(input: {
  axis: Axis;
  field: string;
  conversion: PositionConversionContext;
  decision: TemporalDecision;
}): void {
  const { axis, field, conversion, decision } = input;
  const reducesFullValue = kindReducesFullValue(conversion.requestedKind);
  const compatibleReduction =
    reducesFullValue && (decision.kind === "date" || decision.kind === "datetime");
  if (
    decision.kind === null ||
    conversion.requestedKind === undefined ||
    decision.kind === conversion.requestedKind ||
    compatibleReduction
  )
    return;
  const message = `The ${axis} scale requests ${conversion.requestedKind} values, but field "${field}" parses as ${decision.kind}. Choose the matching date/datetime scale or parser.`;
  throw new PipelineError("temporal-parse-failed", `/scales/${axis}/temporalKind`, message, {
    code: "temporal-parse-failed",
    severity: "error",
    path: `/scales/${axis}/temporalKind`,
    problem: `Field "${field}" does not match temporalKind "${conversion.requestedKind}".`,
    cause: message,
    fixes: [
      { description: `Use temporalKind "${decision.kind}" for this field.` },
      { description: `Choose a parser that produces ${conversion.requestedKind} values.` },
    ],
    evidence: { values: decision.evidence },
    documentationUrl: temporalPreflightDocs("temporal-parse-failed"),
  });
}

const YEAR_RE = /^\d{4}$/;
const YM_RE = /^\d{4}[-/.](?:0?[1-9]|1[0-2])$/;
const MY_RE = /^(?:0?[1-9]|1[0-2])[-/.]\d{4}$/;
const YQ_RE = /^\d{4}[-/.]?Q[1-4]$/i;
const DASH_YMD_PREFIX_RE = /^\d{4}-\d{2}-\d{2}/;
const ORDERED_DATE_RE =
  /^(?:\d{4}([-/.])\d{1,2}\1\d{1,2}|\d{1,2}([-/.])\d{1,2}\2\d{4})(?:[T ]\d{2}:\d{2}(?::\d{2})?)?$/;
const DATE_LIKE_PATTERNS = [YEAR_RE, YM_RE, MY_RE, YQ_RE, ORDERED_DATE_RE] as const;

function matchesDateLikePattern(pattern: RegExp, value: string): boolean {
  if (pattern === ORDERED_DATE_RE && value.includes("-") && DASH_YMD_PREFIX_RE.test(value)) {
    return false;
  }
  return pattern.test(value);
}

function looksLikeTemporalStrings(raw: readonly CellValue[]): boolean {
  let nonNullCount = 0;
  let matching: readonly RegExp[] = DATE_LIKE_PATTERNS;
  for (const value of raw) {
    if (value === null || value === undefined) continue;
    if (typeof value !== "string") return false;
    nonNullCount++;
    matching = matching.filter((pattern) => matchesDateLikePattern(pattern, value));
    if (matching.length === 0) return false;
  }
  return nonNullCount > 0;
}

function reportRuntimeMissing(input: {
  table: ColumnTable;
  axis: Axis;
  field: string;
  conversion: PositionConversionContext;
  decision: TemporalDecision;
  outputs: PreflightOutputs;
}): boolean {
  const { table, axis, field, conversion, decision, outputs } = input;
  if (conversion.parser !== "auto" || getTemporalRuntime() !== null) return false;
  const leanTemporal = decision.status === "temporal";
  if (!leanTemporal && !looksLikeTemporalStrings(table.column(field))) return false;
  const scaleComponent = `<Scale${axis.toUpperCase()}Date />`;
  const chosen = leanTemporal
    ? `field "${field}" rendered on a lean time scale without calendar tick formatting`
    : `field "${field}" remained discrete because the temporal runtime is not loaded`;
  const howToOverride = leanTemporal
    ? `Call installTemporal() or render ${scaleComponent} for calendar-aware ticks and formatting.`
    : `Call installTemporal() or render ${scaleComponent} to parse date strings, or use scale${axis.toUpperCase()}Discrete() to keep them categorical.`;
  outputs.advisories.push({
    code: "temporal-runtime-missing",
    path: `scales.${axis}`,
    chosen,
    howToOverride,
  });
  outputs.diagnostics.push({
    code: "temporal-runtime-missing",
    severity: "advisory",
    path: `/scales/${axis}`,
    problem: leanTemporal
      ? `Field "${field}" used lean date parsing without the temporal runtime.`
      : `Field "${field}" matches a date format, but the temporal runtime is not loaded.`,
    cause: "The chart did not call installTemporal() or render a date scale component.",
    fixes: [
      { description: `Call installTemporal() before rendering or render ${scaleComponent}.` },
      ...(leanTemporal
        ? []
        : [
            {
              description: "Keep the values as discrete categories.",
              portable: { scales: { [axis]: { type: "band" as const } } },
              typescript: `.scale${axis.toUpperCase()}Discrete()`,
            },
          ]),
    ],
    documentationUrl: temporalPreflightDocs("temporal-runtime-missing"),
  });
  return true;
}

function reportInference(input: {
  table: ColumnTable;
  axis: Axis;
  field: string;
  conversion: PositionConversionContext;
  decision: TemporalDecision;
  outputs: PreflightOutputs;
}): void {
  if (reportRuntimeMissing(input)) return;
  const { axis, field, conversion, decision, outputs } = input;
  if (
    conversion.parser === "auto" &&
    decision.status === "temporal" &&
    decision.parser === "year"
  ) {
    outputs.advisories.push({
      code: "temporal-year-inferred",
      path: `scales.${axis}`,
      chosen: `four-digit strings in "${field}" treated as calendar years`,
      howToOverride: `Use scale${axis.toUpperCase()}Discrete() or set scales.${axis}.type to "band" for year-like identifiers.`,
    });
    outputs.diagnostics.push({
      code: "temporal-year-inferred",
      severity: "advisory",
      path: `/scales/${axis}`,
      problem: `Four-digit strings in "${field}" were interpreted as calendar years.`,
      cause: "Value-only evidence cannot distinguish calendar years from four-digit identifiers.",
      fixes: [
        {
          description: "Keep the values as discrete identifiers.",
          portable: { scales: { [axis]: { type: "band" } } },
          typescript: `.scale${axis.toUpperCase()}Discrete()`,
        },
      ],
      evidence: { values: decision.evidence },
      documentationUrl: temporalPreflightDocs("temporal-year-inferred"),
    });
    return;
  }
  if (conversion.requestedTime || decision.status !== "ambiguous") {
    reportInvalidInference(input);
    return;
  }
  outputs.advisories.push({
    code: "temporal-inference-ambiguous",
    path: `scales.${axis}`,
    chosen: `field "${field}" kept discrete because date order is ambiguous (${decision.candidates.join(", ")})`,
    howToOverride: `Set scales.${axis}.parse to the intended order, such as "dmy" or "mdy".`,
  });
  outputs.diagnostics.push({
    code: "temporal-inference-ambiguous",
    severity: "advisory",
    path: `/scales/${axis}`,
    problem: `Field "${field}" was kept discrete because its date order is ambiguous.`,
    cause: `The sampled values match multiple parser orders: ${decision.candidates.join(", ")}.`,
    fixes: decision.candidates.map((parser) => ({
      description: `Parse with ${parser}.`,
      portable: { scales: { [axis]: { type: "time", parse: parser } } },
    })),
    evidence: { values: decision.evidence, candidates: decision.candidates },
    documentationUrl: temporalPreflightDocs("temporal-inference-ambiguous"),
  });
}

function reportInvalidInference(input: {
  axis: Axis;
  field: string;
  conversion: PositionConversionContext;
  decision: TemporalDecision;
  outputs: PreflightOutputs;
}): void {
  const { axis, field, conversion, decision, outputs } = input;
  if (conversion.requestedTime || decision.status !== "invalid") return;
  outputs.advisories.push({
    code: "temporal-inference-invalid",
    path: `scales.${axis}`,
    chosen: `field "${field}" kept discrete because ${decision.failedCount} value(s) failed whole-column temporal validation`,
    howToOverride: `Correct the values, set scales.${axis}.parse explicitly, or force type: "band".`,
  });
  outputs.diagnostics.push({
    code: "temporal-inference-invalid",
    severity: "advisory",
    path: `/scales/${axis}`,
    problem: `Field "${field}" was kept discrete after whole-column validation failed.`,
    cause: `${decision.failedCount} value(s) did not match the sampled temporal family.`,
    fixes: [
      { description: "Correct the rejected values or supply an explicit parser." },
      {
        description: "Keep the field discrete.",
        portable: { scales: { [axis]: { type: "band" } } },
      },
    ],
    evidence: {
      ...(decision.failures !== undefined && {
        values: decision.failures.map((failure) => failure.value),
      }),
      failedCount: decision.failedCount,
    },
    documentationUrl: temporalPreflightDocs("temporal-inference-invalid"),
  });
}

function inferredParser(decision: TemporalDecision): TemporalParserName | undefined {
  return TEMPORAL_PARSER_NAMES.find(
    (candidate): candidate is TemporalParserName => candidate === decision.parser,
  );
}

function recordScaleDecision(input: {
  axis: Axis;
  field: string;
  conversion: PositionConversionContext;
  decision: TemporalDecision;
  parser: TemporalParserName | undefined;
  decisions: ScaleDecision[];
}): void {
  const { axis, field, conversion, decision, parser, decisions } = input;
  const reportable =
    decision.status === "temporal" ||
    decision.status === "ambiguous" ||
    decision.status === "invalid" ||
    conversion.requestedTime;
  if (!reportable) return;
  const portableParser = conversion.parser === "auto" ? parser : conversion.parser;
  const portableOverride: PositionScaleSpec =
    decision.status === "temporal"
      ? {
          type: "time",
          ...(decision.kind !== null && { temporalKind: decision.kind }),
          ...(portableParser === undefined ? {} : { parse: portableParser }),
        }
      : { type: "band" };
  decisions.push({
    aesthetic: axis,
    field,
    status: decision.status === "temporal" ? "temporal" : "nominal",
    parser: decision.status === "temporal" ? decision.parser : null,
    kind: decision.kind,
    precision: decision.precision,
    evidence: decision.evidence,
    validatedCount: decision.validatedCount,
    ambiguity: decision.status === "ambiguous" ? decision.candidates : [],
    portableOverride,
  });
}

function resolvedConversion(
  conversion: PositionConversionContext,
  decision: TemporalDecision,
  parser: TemporalParserName | undefined,
): PositionConversionContext {
  if (conversion.parser !== "auto" || decision.status !== "temporal" || parser === undefined) {
    return conversion;
  }
  return Object.freeze({
    ...conversion,
    parser,
    options: Object.freeze({ ...conversion.options }),
  });
}

function resolutionKey(
  binding: LayerBinding,
  axis: Axis,
  field: string,
  conversion: PositionConversionContext,
): string {
  return `${binding.sourceId}|${axis}|${field}|${positionConversionKey(conversion)}`;
}

function processTemporalAxis(input: {
  binding: LayerBinding;
  layerTable: ColumnTable;
  axis: Axis;
  resolvedByKey: Map<string, PositionConversionContext>;
  outputs: PreflightOutputs;
}): void {
  const { binding, layerTable, axis, resolvedByKey, outputs } = input;
  const axisConversion = axis === "x" ? binding.xConversion : binding.yConversion;
  if (axisConversion.forcedDiscrete || axisConversion.forcedNonTemporal) return;
  assertTemporalConfiguration(axis, axisConversion);
  const fieldResolutions: PositionConversionContext[] = [];
  for (const field of new Set(axisFields(binding, axis))) {
    if (field === null || !layerTable.has(field)) continue;
    const key = resolutionKey(binding, axis, field, axisConversion);
    const cachedResolution = resolvedByKey.get(key);
    if (cachedResolution !== undefined) {
      fieldResolutions.push(cachedResolution);
      continue;
    }
    const decision = layerTable.parsed(
      field,
      axisConversion.sourceParser,
      axisConversion.options,
    ).decision;
    // An explicit parser needs the temporal runtime: assertTemporalConfiguration throws without it.
    if (axisConversion.parser !== "auto" && decision.failedCount > 0) {
      requireTemporalSupport().reportFieldParseFailures({
        axis,
        field,
        conversion: axisConversion,
        decision,
        outputs,
      });
    } else {
      assertRequestedTemporal({
        table: layerTable,
        axis,
        field,
        conversion: axisConversion,
        decision,
      });
    }
    assertTemporalKind({ axis, field, conversion: axisConversion, decision });
    reportInference({
      table: layerTable,
      axis,
      field,
      conversion: axisConversion,
      decision,
      outputs,
    });
    const parser = inferredParser(decision);
    recordScaleDecision({
      axis,
      field,
      conversion: axisConversion,
      decision,
      parser,
      decisions: outputs.decisions,
    });
    const resolution = resolvedConversion(axisConversion, decision, parser);
    resolvedByKey.set(key, resolution);
    fieldResolutions.push(resolution);
  }
  const uniqueResolutions = new Map(
    fieldResolutions.map((resolution) => [positionConversionKey(resolution), resolution]),
  );
  const resolvedAxisConversion =
    uniqueResolutions.size === 1 ? uniqueResolutions.values().next().value! : axisConversion;
  if (axis === "x") binding.xConversion = resolvedAxisConversion;
  else binding.yConversion = resolvedAxisConversion;
}

export function preflightTemporalFields(input: {
  table: ColumnTable;
  bindings: readonly LayerBinding[];
  warnings: PipelineWarning[];
  advisories: Advisory[];
}): { decisions: ScaleDecision[]; diagnostics: ScaleDiagnostic[] } {
  const { table, bindings, warnings, advisories } = input;
  const resolvedByKey = new Map<string, PositionConversionContext>();
  const decisions: ScaleDecision[] = [];
  const diagnostics: ScaleDiagnostic[] = [];
  const outputs: PreflightOutputs = { warnings, advisories, decisions, diagnostics };
  for (const binding of bindings) {
    const layerTable = binding.sourceTable ?? table;
    for (const axis of ["x", "y"] as const) {
      processTemporalAxis({ binding, layerTable, axis, resolvedByKey, outputs });
    }
  }
  return { decisions, diagnostics };
}
