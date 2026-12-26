/**
 * Size/linewidth/alpha sequential/binned data-aware scale checks (incl. temporal).
 * Shared temporal rules: scale-temporal-rules.ts.
 * Barrel: validate-data-checks-style.ts. Orchestrator: validate-data-checks.ts.
 */
import type { SpecError } from "./errors.js";
import { cellToNumber } from "./primitives.js";
import type { FieldEvidenceEntry } from "./validate-data-evidence.js";
import {
  censoredTemporalRecovers,
  evaluateTemporalCensorRecovery,
  extractScaleTemporalConfig,
  isPartialInvalidKindConflict,
  parseTemporalBoundForConfig,
  temporalKindMismatch,
  type ChannelFieldUse,
  type ExtractedScaleTemporalConfig,
  type ScaleTemporalConfigInput,
  type TemporalCensorRecovery,
} from "./scale-temporal-rules.js";

type StyleAesthetic = "size" | "linewidth" | "alpha";

/** Format an arbitrary value for a diagnostic message without ever throwing.
 *  Tier-2 runs after schema errors, so a schema-invalid JS constant (BigInt,
 *  Symbol, circular object) can reach a message; JSON.stringify throws on BigInt
 *  and String() throws on Symbol, so fall back through both to the type name. */
function safeFormatConstant(value: unknown): string {
  try {
    const json = JSON.stringify(value);
    if (json !== undefined) return json;
  } catch {
    /* BigInt / circular — fall through */
  }
  try {
    return String(value);
  } catch {
    return typeof value;
  }
}

function suppressForMalformedBinnedBreaks(
  setup: ExtractedScaleTemporalConfig,
  recovery: TemporalCensorRecovery,
): boolean {
  // Structural gate already emits `scale-binned-breaks` before scale training
  // regardless of `parseFailure`, `parse`, or `kindConflicts`.
  return setup.requestsTemporal && recovery.binnedBreaksMalformed;
}

function styleKindMismatchError(input: {
  aesthetic: StyleAesthetic;
  expectedKind: string;
  actualKind: "date" | "datetime" | "time";
  subject: string;
}): SpecError {
  return {
    code: "scale-type-mismatch",
    path: `/scales/${input.aesthetic}`,
    message: `scales.${input.aesthetic} requests temporal kind "${input.expectedKind}" but ${input.subject} parses as "${input.actualKind}".`,
    fix: {
      description: `Use the ${input.actualKind} ${input.aesthetic} helper or correct the source precision.`,
    },
  };
}

function styleFieldTemporalMismatch(
  aesthetic: StyleAesthetic,
  field: string,
  type: "quantitative" | "nominal" | "ordinal" | "temporal",
  setup: ExtractedScaleTemporalConfig,
): SpecError {
  if (type === "quantitative") {
    return {
      code: "scale-type-mismatch",
      path: `/scales/${aesthetic}`,
      message: `scales.${aesthetic} requests temporal values but field "${field}" is quantitative (numbers are not treated as temporal without a successful epoch parse).`,
      fix: {
        description: `Map a temporal field, use a working parse: { epoch: "ms" | "s" }, or remove temporal ${aesthetic} options.`,
      },
    };
  }
  return {
    code: "scale-type-mismatch",
    path: `/scales/${aesthetic}`,
    message: `scales.${aesthetic} requests temporal values but field "${field}" is ${type}.`,
    fix: {
      description: setup.hasExplicitParser
        ? `Correct the rejected values, choose the matching parser, or set parseFailure: "censor" explicitly.`
        : `Set scales.${aesthetic}.parse to the exact temporal order, or use type: "ordinal".`,
    },
  };
}

function profileQuantitativeStyleError(input: {
  aesthetic: StyleAesthetic;
  field: string;
  setup: ExtractedScaleTemporalConfig;
  recovers: boolean;
}): SpecError | null {
  const { aesthetic, field, setup, recovers } = input;
  if (setup.hasEpochParser) {
    if (!temporalKindMismatch(setup.temporalKind, "datetime")) return null;
    return {
      code: "scale-type-mismatch",
      path: `/scales/${aesthetic}`,
      message: `scales.${aesthetic} requests temporal kind "${setup.temporalKind}" but an epoch parser yields "datetime".`,
      fix: {
        description: `Set scales.${aesthetic}.temporalKind to "datetime", or use a parser that yields ${setup.temporalKind} values.`,
      },
    };
  }
  return recovers ? null : styleFieldTemporalMismatch(aesthetic, field, "quantitative", setup);
}

function numericStyleFieldTemporalError(input: {
  aesthetic: StyleAesthetic;
  use: ChannelFieldUse;
  info: FieldEvidenceEntry;
  type: "quantitative" | "nominal" | "ordinal" | "temporal";
  setup: ExtractedScaleTemporalConfig;
  recovery: TemporalCensorRecovery;
}): SpecError | null {
  const { aesthetic, use, info, type, setup, recovery } = input;
  if (!setup.inputsUsable) return null;
  if (type === "temporal" && info.values === null) return null;
  const decision = info.decision(setup.parser, setup.options);
  const recovers = censoredTemporalRecovers({
    setup,
    decision,
    field: use.field,
    recovery,
  });
  if (decision === null && info.values === null && type === "quantitative") {
    return profileQuantitativeStyleError({ aesthetic, field: use.field, setup, recovers });
  }
  if (decision?.status !== "temporal" && !recovers) {
    if (isPartialInvalidKindConflict(recovery, decision)) return null;
    return styleFieldTemporalMismatch(aesthetic, use.field, type, setup);
  }
  const actualKind = decision?.kind ?? null;
  if (
    actualKind !== null &&
    setup.temporalKind !== undefined &&
    temporalKindMismatch(setup.temporalKind, actualKind) &&
    !recovery.conflictingKinds.has(actualKind)
  ) {
    return styleKindMismatchError({
      aesthetic,
      expectedKind: setup.temporalKind,
      actualKind,
      subject: `field "${use.field}"`,
    });
  }
  return null;
}

/** A scaled numeric-style constant is checked against resolveNumericStyleValueView. */
function numericStyleConstantError(input: {
  value: unknown;
  aesthetic: StyleAesthetic;
  configType: string;
  setup: ExtractedScaleTemporalConfig;
  recovery: TemporalCensorRecovery;
}): SpecError | null {
  const { value, aesthetic, configType, setup, recovery } = input;
  if (!setup.requestsTemporal) {
    // Non-temporal: accept exactly what cellToNumber() coerces to a finite number.
    if (Number.isFinite(cellToNumber(value))) return null;
    return {
      code: "scale-type-mismatch",
      path: `/scales/${aesthetic}`,
      message: `scales.${aesthetic}.type is "${configType}" but the scaled constant ${safeFormatConstant(value)} is not numeric; ${configType} ${aesthetic} scales need quantitative or temporal values.`,
      fix: {
        description: `Use a numeric scaled constant, or set scales.${aesthetic}.type to "ordinal".`,
        example: { type: "ordinal" },
      },
    };
  }
  if (!setup.inputsUsable) return null;
  const parsed = parseTemporalBoundForConfig(value, setup);
  if (parsed === null) {
    const recovers = censoredTemporalRecovers({
      setup,
      decision: null,
      field: null,
      recovery,
    });
    if (recovers) return null;
    return {
      code: "scale-type-mismatch",
      path: `/scales/${aesthetic}`,
      message: `scales.${aesthetic} requests temporal values but the scaled constant ${safeFormatConstant(value)} is not temporal; use a temporal constant or a working parse.`,
      fix: {
        description: `Use a temporal scaled constant, add a working parse: { epoch: "ms" | "s" }, or remove temporal ${aesthetic} options.`,
      },
    };
  }
  if (setup.temporalKind !== undefined && temporalKindMismatch(setup.temporalKind, parsed.kind)) {
    if (recovery.conflictingKinds.has(parsed.kind)) return null;
    return styleKindMismatchError({
      aesthetic,
      expectedKind: setup.temporalKind,
      actualKind: parsed.kind,
      subject: `the scaled constant ${safeFormatConstant(value)}`,
    });
  }
  return null;
}

function numericStyleChannelKindConflictError(
  aesthetic: StyleAesthetic,
  setup: ExtractedScaleTemporalConfig,
  recovery: TemporalCensorRecovery,
): SpecError | null {
  if (
    !recovery.kindConflicts ||
    setup.temporalKind === undefined ||
    recovery.conflictingKind === null
  ) {
    return null;
  }
  return {
    code: "scale-type-mismatch",
    path: `/scales/${aesthetic}`,
    message: `scales.${aesthetic} requests temporal kind "${setup.temporalKind}" but a channel value parses as "${recovery.conflictingKind}".`,
    fix: {
      description: `Use ${setup.temporalKind} values for every ${aesthetic} mapping and scaled constant, or set temporalKind to "${recovery.conflictingKind}".`,
    },
  };
}

/**
 * Size/linewidth/alpha sequential/binned scale vs field/constant types (incl. temporal).
 */
export function checkNumericStyleScaleDataCompatibility(input: {
  scales: Record<string, unknown> | undefined;
  evidenceOf: (use: ChannelFieldUse) => FieldEvidenceEntry | undefined;
  numericStyleFields: Record<StyleAesthetic, ChannelFieldUse[]>;
  numericStyleScaledConstants: Record<StyleAesthetic, unknown[]>;
}): SpecError[] {
  const { scales, evidenceOf, numericStyleFields, numericStyleScaledConstants } = input;
  const errors: SpecError[] = [];
  for (const aesthetic of ["size", "linewidth", "alpha"] as const) {
    const config = scales?.[aesthetic] as ScaleTemporalConfigInput | undefined;
    if (config?.type !== "sequential" && config?.type !== "binned") continue;
    const setup = extractScaleTemporalConfig(config);
    const recovery = evaluateTemporalCensorRecovery({
      config,
      setup,
      uses: numericStyleFields[aesthetic],
      constants: numericStyleScaledConstants[aesthetic],
      evidenceOf,
    });
    if (suppressForMalformedBinnedBreaks(setup, recovery)) continue;
    const conflictError = numericStyleChannelKindConflictError(aesthetic, setup, recovery);
    if (conflictError !== null) errors.push(conflictError);

    for (const use of numericStyleFields[aesthetic]) {
      const info = evidenceOf(use);
      const type = info?.type ?? null;
      if (info === undefined || type === null) continue;
      if (setup.requestsTemporal) {
        const error = numericStyleFieldTemporalError({
          aesthetic,
          use,
          info,
          type,
          setup,
          recovery,
        });
        if (error !== null) errors.push(error);
        continue;
      }
      if (type !== "nominal" && type !== "ordinal") continue;
      errors.push({
        code: "scale-type-mismatch",
        path: `/scales/${aesthetic}`,
        message: `scales.${aesthetic}.type is "${config.type}" but field "${use.field}" is ${type}; ${config.type} ${aesthetic} scales need quantitative or temporal values.`,
        fix: {
          description: `Set scales.${aesthetic}.type to "ordinal", or map a quantitative field.`,
          example: { type: "ordinal" },
        },
      });
    }
    for (const value of numericStyleScaledConstants[aesthetic]) {
      const error = numericStyleConstantError({
        value,
        aesthetic,
        configType: config.type,
        setup,
        recovery,
      });
      if (error !== null) errors.push(error);
    }
  }
  return errors;
}
