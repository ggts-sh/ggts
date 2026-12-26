/**
 * Position (x/y) data-aware scale checks.
 *
 * Two entry points (must stay on opposite sides of resolveLayerFieldEvidence):
 *  - validateTemporalAxisConfiguration — pre-evidence config errors + invalidPositionAxes
 *  - checkPositionScaleDataCompatibility — post-layer scale/type vs field evidence
 *
 * Shared temporal rules: scale-temporal-rules.ts.
 * Color: validate-data-checks-color.ts. Style: validate-data-checks-style.ts (finite + numeric).
 * Orchestrator: validate-data-checks.ts.
 */
import type { SpecError } from "./errors.js";
import type { PositionScaleSpec } from "./schema.js";
import { temporalParserConfigurationError } from "./temporal-parse.js";
import {
  parseTemporalInterval,
  temporalLabelConfigurationError,
  temporalLocaleConfigurationError,
} from "./temporal-interval.js";
import type { FieldEvidenceEntry } from "./validate-data-evidence.js";
import { temporalGuideTypeMismatchError } from "./structural-gate.js";
import { kindReducesFullValue } from "./temporal-parse-core.js";
import {
  censoredTemporalRecovers,
  evaluateTemporalCensorRecovery,
  extractScaleTemporalConfig,
  scaleRequestsTime,
  temporalKindMismatch,
  type ChannelFieldUse,
  type ExtractedScaleTemporalConfig,
  type TemporalCensorRecovery,
} from "./scale-temporal-rules.js";

const AXIS_CHANNELS = ["x", "y"] as const;

function temporalAxisConfigurationError(config: PositionScaleSpec | undefined): string | null {
  const setup = extractScaleTemporalConfig(config, { position: true });
  const parserError = temporalParserConfigurationError(setup.parser, setup.options);
  if (parserError !== null) return parserError;
  const intervalError = temporalIntervalConfigurationError(config);
  if (intervalError !== null) return intervalError;
  const labelError =
    config?.dateLabels === undefined
      ? null
      : temporalLabelConfigurationError(config.dateLabels, config.temporalKind);
  if (labelError !== null) return labelError;
  return config?.locale === undefined ? null : temporalLocaleConfigurationError(config.locale);
}

function temporalIntervalConfigurationError(config: PositionScaleSpec | undefined): string | null {
  for (const interval of [config?.dateBreaks, config?.dateMinorBreaks]) {
    if (interval === undefined) continue;
    try {
      parseTemporalInterval(interval);
    } catch (error) {
      return error instanceof Error ? error.message : "invalid temporal interval";
    }
  }
  return null;
}

/**
 * Validate temporal axis configuration before field evidence is resolved.
 * Errors here are included even when data/profile is missing or invalid.
 * Returns invalidPositionAxes so post-layer position checks skip broken axes.
 */
export function validateTemporalAxisConfiguration(scales: Record<string, unknown> | undefined): {
  errors: SpecError[];
  invalidPositionAxes: Set<"x" | "y">;
} {
  const errors: SpecError[] = [];
  const invalidPositionAxes = new Set<"x" | "y">();
  for (const axis of AXIS_CHANNELS) {
    const config = scales?.[axis] as PositionScaleSpec | undefined;
    const mismatch = temporalGuideTypeMismatchError(scales, axis);
    if (mismatch !== null) {
      invalidPositionAxes.add(axis);
      errors.push(mismatch);
      continue;
    }
    if (
      config?.locale !== undefined &&
      (config.type === "linear" || config.type === "log" || config.type === "binned")
    ) {
      const error = temporalLocaleConfigurationError(config.locale);
      if (error !== null) {
        invalidPositionAxes.add(axis);
        errors.push({
          code: "scale-type-mismatch",
          path: `/scales/${axis}/locale`,
          message: `scales.${axis} has invalid numeric locale: ${error}.`,
          fix: {
            description: "Use a supported BCP 47 locale such as en-US, es-ES, de-DE, or fr-FR.",
          },
        });
      }
    }
    if (config?.type === "band" || !scaleRequestsTime(scales, axis)) continue;
    const configurationError = temporalAxisConfigurationError(config);
    if (configurationError === null) continue;
    invalidPositionAxes.add(axis);
    errors.push({
      code: "scale-type-mismatch",
      path: `/scales/${axis}`,
      message: `scales.${axis} has invalid temporal configuration: ${configurationError}.`,
      fix: {
        description: "Correct the parser, interval, label, locale, or timezone configuration.",
      },
    });
  }
  return { errors, invalidPositionAxes };
}

/** Post-layer x/y scale type compatibility against collected field uses. */
export function checkPositionScaleDataCompatibility(input: {
  scales: Record<string, unknown> | undefined;
  evidenceOf: (use: ChannelFieldUse) => FieldEvidenceEntry | undefined;
  axisFields: Record<"x" | "y", ChannelFieldUse[]>;
  invalidPositionAxes: ReadonlySet<"x" | "y">;
}): SpecError[] {
  const { scales, evidenceOf, axisFields, invalidPositionAxes } = input;
  const errors: SpecError[] = [];

  for (const axis of AXIS_CHANNELS) {
    const config = scales?.[axis] as PositionScaleSpec | undefined;
    const setup = extractScaleTemporalConfig(config, { position: true });
    const declared =
      config?.type === "band" ? "band" : setup.requestsTemporal ? "time" : config?.type;
    if (declared === undefined || declared === "band" || invalidPositionAxes.has(axis)) continue;
    const recovery =
      declared === "time"
        ? evaluateTemporalCensorRecovery({
            config,
            setup,
            uses: axisFields[axis],
            evidenceOf,
          })
        : null;
    for (const use of axisFields[axis]) {
      const info = evidenceOf(use);
      if (info === undefined || info.type === null) continue;
      const type = info.type;
      if (declared === "time" && recovery !== null) {
        errors.push(...timePositionErrors(axis, use, info, setup, recovery));
      } else if (
        (declared === "log" || declared === "linear") &&
        (type === "nominal" || type === "ordinal")
      ) {
        errors.push(linearPositionError(axis, declared, use, type));
      }
    }
  }
  return errors;
}

function columnAcceptsTimeOfDay(values: readonly unknown[] | null): boolean {
  if (values === null) return false;
  let saw = false;
  for (const value of values) {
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

function timePositionErrors(
  axis: "x" | "y",
  use: ChannelFieldUse,
  info: FieldEvidenceEntry,
  setup: ExtractedScaleTemporalConfig,
  recovery: TemporalCensorRecovery,
): SpecError[] {
  const decision = info.decision(setup.parser, setup.options);
  const profileTemporal = info.values === null && info.type === "temporal";
  const acceptsCyclicalValue =
    (setup.temporalKind === "time" || setup.temporalKind === "monthDay") &&
    kindReducesFullValue(setup.temporalKind) &&
    columnAcceptsTimeOfDay(info.values);
  const recovers = censoredTemporalRecovers({
    setup,
    decision,
    field: use.field,
    recovery,
  });
  if (decision?.status === "temporal" || profileTemporal || acceptsCyclicalValue || recovers) {
    const actualKind = decision?.kind ?? null;
    if (
      actualKind !== null &&
      temporalKindMismatch(setup.temporalKind, actualKind, { position: true })
    ) {
      return [
        {
          code: "scale-type-mismatch",
          path: use.path,
          message: `scales.${axis}.temporalKind is "${setup.temporalKind}" but field "${use.field}" parses as ${actualKind}.`,
          fix: {
            description: `Use temporalKind "${actualKind}" or choose a parser that produces ${setup.temporalKind} values.`,
          },
        },
      ];
    }
    return [];
  }
  const firstFailure = decision?.failures?.[0];
  const detail =
    firstFailure === undefined
      ? temporalDecisionDetail(decision)
      : ` Parser ${JSON.stringify(setup.parser)} rejected ${decision?.failedCount ?? 0} value(s), including row ${firstFailure.index}: ${JSON.stringify(firstFailure.value)}.`;
  return [
    {
      code: "scale-type-mismatch",
      path: use.path,
      message: `scales.${axis} requests time but field "${use.field}" is ${info.type}.${detail}`,
      fix: {
        description: setup.hasExplicitParser
          ? `Correct the rejected values, choose the matching scales.${axis}.parse value, or use parseFailure: "censor" explicitly.`
          : `Set scales.${axis}.parse to an explicit temporal order, or set scales.${axis}.type to "band" to keep categories.`,
      },
    },
  ];
}

function temporalDecisionDetail(decision: ReturnType<FieldEvidenceEntry["decision"]>): string {
  if (decision?.status === "ambiguous") {
    return ` Automatic temporal inference was ambiguous between: ${decision.candidates.join(", ")}.`;
  }
  if (decision?.status === "invalid") {
    return ` Automatic temporal inference failed whole-column validation for ${decision.failedCount} value(s).`;
  }
  return "";
}

function linearPositionError(
  axis: "x" | "y",
  declared: "log" | "linear",
  use: ChannelFieldUse,
  type: "nominal" | "ordinal",
): SpecError {
  return {
    code: "scale-type-mismatch",
    path: use.path,
    message: `scales.${axis}.type is "${declared}" but field "${use.field}" is ${type}; use a band scale (or a quantitative field).`,
    fix: { description: `Set scales.${axis}.type to "band".` },
  };
}
