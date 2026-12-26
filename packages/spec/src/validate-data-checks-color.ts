/**
 * Color/fill data-aware scale checks (manual domain/range, sequential, temporal).
 * Looks up per-layer evidence via `evidenceOf` and `ChannelFieldUse.layerIndex`
 * so multi-table same-name fields keep independent types (#609 / #844).
 * Shared temporal rules: scale-temporal-rules.ts.
 * Position: validate-data-checks-position.ts. Style: validate-data-checks-style.ts (finite + numeric).
 * Orchestrator: validate-data-checks.ts.
 */
import type { SpecError } from "./errors.js";
import { cellToNumber, encodeKey } from "./primitives.js";
import { configuredColorScaleType } from "./scale-helpers.js";
import type { ColorScaleSpec } from "./schema.js";
import { SEQUENTIAL_SCHEME_NAMES } from "./schema-names.js";
import type { FieldEvidenceEntry } from "./validate-data-evidence.js";
import {
  censoredTemporalRecovers,
  evaluateTemporalCensorRecovery,
  extractScaleTemporalConfig,
  isPartialInvalidKindConflict,
  parseExplicitDomainBounds,
  parseMonotonicBinnedBounds,
  parseTemporalBoundForConfig,
  temporalKindMismatch,
  type ChannelFieldUse,
  type ExtractedScaleTemporalConfig,
  type TemporalCensorRecovery,
} from "./scale-temporal-rules.js";

const COLOR_CHANNELS = ["color", "fill"] as const;
const SEQUENTIAL_SCHEMES = new Set<string>(SEQUENTIAL_SCHEME_NAMES);

function isNonNullDiscreteKey(value: unknown): boolean {
  if (value === null || typeof value === "symbol" || typeof value === "function") return false;
  return typeof value !== "object" || value instanceof Date;
}

/** Exact domain size, or a lower bound when some field values are unknown. */
type ManualDomainEstimate = { readonly kind: "exact" | "min"; readonly size: number };

function expectedManualDomainLength(
  domain: unknown,
  fieldValueLists: readonly (readonly unknown[] | null | undefined)[],
  scaledConstants: readonly unknown[] = [],
): ManualDomainEstimate | null {
  if (Array.isArray(domain)) {
    return { kind: "exact", size: domain.filter((value) => value !== null).length };
  }
  // DataProfile fields have values: null. Unknown field values disable an
  // exact inference, but known scaled constants still yield a lower bound
  // (runtime domain is at least those constants, plus any field categories).
  const seen = new Set<string>();
  const seenColumns = fieldValueLists.length > 1 ? new Set<readonly unknown[]>() : null;
  let sawValues = false;
  let unknownFieldValues = false;
  for (const values of fieldValueLists) {
    if (values === null || values === undefined) {
      unknownFieldValues = true;
      continue;
    }
    if (seenColumns?.has(values) === true) continue;
    seenColumns?.add(values);
    for (const value of values) {
      if (!isNonNullDiscreteKey(value)) continue;
      sawValues = true;
      seen.add(encodeKey(value));
    }
  }
  for (const value of scaledConstants) {
    if (!isNonNullDiscreteKey(value)) continue;
    sawValues = true;
    seen.add(encodeKey(value));
  }
  if (!sawValues) return null;
  return { kind: unknownFieldValues ? "min" : "exact", size: seen.size };
}

function manualColorRangeErrors(input: {
  channel: "color" | "fill";
  config: ColorScaleSpec | undefined;
  effectiveType: string | undefined;
  uses: readonly ChannelFieldUse[];
  constants: readonly unknown[];
  evidenceOf: (use: ChannelFieldUse) => FieldEvidenceEntry | undefined;
}): SpecError[] {
  const { channel, config, effectiveType, uses, constants, evidenceOf } = input;
  if (effectiveType !== "manual" && config?.type !== "manual") return [];
  if (!Array.isArray(config?.range)) return [];
  const expected = expectedManualDomainLength(
    config.domain,
    uses.map((use) => evidenceOf(use)?.values),
    constants,
  );
  if (expected === null) return [];
  const mismatch =
    expected.kind === "exact"
      ? config.range.length !== expected.size
      : config.range.length < expected.size;
  if (!mismatch) return [];
  return [
    {
      code: "color-manual-domain-range",
      path: `/scales/${channel}`,
      message:
        expected.kind === "exact"
          ? `The manual ${channel} scale needs one range color per domain value (${String(expected.size)} values, ${String(config.range.length)} colors).`
          : `The manual ${channel} scale has at least ${String(expected.size)} known domain values (scaled constants and/or observed categories) but only ${String(config.range.length)} range colors.`,
      fix: {
        description: `Provide at least ${String(expected.size)} range colors, or set scales.${channel}.domain explicitly to match the range length.`,
      },
    },
  ];
}

type ColorFieldInput = {
  channel: "color" | "fill";
  config: ColorScaleSpec | undefined;
  effectiveType: string | undefined;
  inferredFromSequentialScheme: boolean;
  setup: ExtractedScaleTemporalConfig;
  recovery: TemporalCensorRecovery;
  use: ChannelFieldUse;
  evidenceOf: (use: ChannelFieldUse) => FieldEvidenceEntry | undefined;
};

function colorFieldErrors(input: ColorFieldInput): SpecError[] {
  const info = input.evidenceOf(input.use);
  const type = info?.type ?? null;
  const transformError = temporalColorTransformError(input, type);
  if (transformError !== null) return [transformError];
  if (!input.setup.requestsTemporal) {
    return type === "nominal" || type === "ordinal"
      ? [discreteSequentialColorError(input, type)]
      : [];
  }
  if (!input.setup.inputsUsable) return [];
  if (type === "temporal" && info?.values === null) return [];
  if (type === "quantitative") return quantitativeTemporalColorErrors(input, info);
  if (type === "nominal" || type === "ordinal" || type === "temporal") {
    return temporalColorFieldErrors(input, info, type);
  }
  return [];
}

function temporalColorTransformError(
  input: ColorFieldInput,
  type: string | null,
): SpecError | null {
  const transform = input.config?.transform;
  if (type !== "temporal" || transform === undefined || transform === "identity") return null;
  return {
    code: "scale-type-mismatch",
    path: input.use.path,
    message: `scales.${input.channel}.transform is "${transform}" but field "${input.use.field}" is temporal; temporal color scales permit only the identity transform.`,
    fix: {
      description: `Remove scales.${input.channel}.transform to keep temporal inference, or map a non-temporal quantitative field.`,
    },
  };
}

function quantitativeTemporalColorErrors(
  input: ColorFieldInput,
  info: FieldEvidenceEntry | undefined,
): SpecError[] {
  const decision = info?.decision(input.setup.parser, input.setup.options) ?? null;
  const recovers = censoredTemporalRecovers({
    setup: input.setup,
    decision,
    field: input.use.field,
    recovery: input.recovery,
  });
  if (decision === null && info?.values === null) {
    if (input.setup.hasEpochParser) {
      if (temporalKindMismatch(input.setup.temporalKind, "datetime")) {
        return [
          {
            code: "scale-type-mismatch",
            path: input.use.path,
            message: `scales.${input.channel} requests temporal kind "${input.setup.temporalKind}" but an epoch parser yields "datetime".`,
            fix: {
              description: `Set scales.${input.channel}.temporalKind to "datetime", or use a parser that yields ${input.setup.temporalKind} values.`,
            },
          },
        ];
      }
      return [];
    }
    return recovers ? [] : [quantitativeColorMismatch(input)];
  }
  if (decision?.status !== "temporal" && !recovers) {
    return [quantitativeColorMismatch(input)];
  }
  const kindError = temporalColorKindError(input, decision?.kind);
  return kindError === null ? [] : [kindError];
}

function quantitativeColorMismatch(input: ColorFieldInput): SpecError {
  return {
    code: "scale-type-mismatch",
    path: input.use.path,
    message: `scales.${input.channel} requests temporal colors but field "${input.use.field}" is quantitative (numbers are not treated as temporal without a successful epoch parse).`,
    fix: {
      description: `Map a temporal field, use a working parse: { epoch: "ms" | "s" }, or remove temporal color options.`,
    },
  };
}

function temporalColorKindError(
  input: ColorFieldInput,
  actualKind: "date" | "datetime" | "time" | null | undefined,
): SpecError | null {
  if (!temporalKindMismatch(input.setup.temporalKind, actualKind)) return null;
  if (
    actualKind !== null &&
    actualKind !== undefined &&
    input.recovery.conflictingKinds.has(actualKind)
  ) {
    return null;
  }
  return {
    code: "scale-type-mismatch",
    path: input.use.path,
    message: `scales.${input.channel} requests temporal kind "${input.setup.temporalKind}" but field "${input.use.field}" parses as "${actualKind}".`,
    fix: {
      description: `Use the ${actualKind} color helper or correct the source precision.`,
    },
  };
}

function discreteSequentialColorError(
  input: ColorFieldInput,
  type: "nominal" | "ordinal",
): SpecError {
  const { channel, config, effectiveType, inferredFromSequentialScheme, use } = input;
  return {
    code: "scale-type-mismatch",
    path: use.path,
    message: inferredFromSequentialScheme
      ? `scales.${channel}.scheme is "${config?.scheme}" and selects a sequential scale, but field "${use.field}" is ${type}; sequential color ramps need quantitative values.`
      : `scales.${channel}.type is "${effectiveType}" but field "${use.field}" is ${type}; quantitative color scales need quantitative or temporal values.`,
    fix: inferredFromSequentialScheme
      ? {
          description: `Set scales.${channel}.scheme to a categorical scheme, remove it to infer an ordinal scale from "${use.field}", or map a quantitative field.`,
          example: { scheme: "observable10" },
        }
      : { description: `Set scales.${channel}.type to "ordinal".` },
  };
}

function temporalColorFieldErrors(
  input: ColorFieldInput,
  info: FieldEvidenceEntry | undefined,
  type: "nominal" | "ordinal" | "temporal",
): SpecError[] {
  const decision = info?.decision(input.setup.parser, input.setup.options) ?? null;
  const recovers = censoredTemporalRecovers({
    setup: input.setup,
    decision,
    field: input.use.field,
    recovery: input.recovery,
  });
  if (decision?.status === "temporal" || recovers) {
    const kindError = temporalColorKindError(input, decision?.kind);
    return kindError === null ? [] : [kindError];
  }
  if (isPartialInvalidKindConflict(input.recovery, decision)) return [];
  const detail = colorTemporalDecisionDetail(decision);
  return [
    {
      code: "scale-type-mismatch",
      path: input.use.path,
      message: `scales.${input.channel} requests temporal colors but field "${input.use.field}" is ${type}.${detail}`,
      fix: {
        description: input.setup.hasExplicitParser
          ? `Correct the rejected values, choose the matching parser, or set parseFailure: "censor" explicitly.`
          : `Set scales.${input.channel}.parse to the exact temporal order, or use type: "ordinal".`,
      },
    },
  ];
}

function colorTemporalDecisionDetail(decision: ReturnType<FieldEvidenceEntry["decision"]>): string {
  if (decision?.status === "ambiguous") {
    return ` Automatic temporal inference was ambiguous between: ${decision.candidates.join(", ")}.`;
  }
  if (decision?.status === "invalid") {
    return ` Temporal parsing rejected ${String(decision.failedCount)} value(s).`;
  }
  return "";
}

function colorBinnedBoundsErrors(input: {
  channel: "color" | "fill";
  config: ColorScaleSpec | undefined;
  effectiveType: string | undefined;
  setup: ExtractedScaleTemporalConfig;
  recovery: TemporalCensorRecovery;
  uses: readonly ChannelFieldUse[];
}): SpecError[] {
  const { channel, config, effectiveType, setup, recovery, uses } = input;
  if (effectiveType !== "binned" || !Array.isArray(config?.breaks)) return [];
  if (setup.requestsTemporal && !setup.inputsUsable) return [];
  const channelHasValidValues =
    recovery.trainingFields.size > 0 ||
    recovery.constantTrains ||
    (!setup.requestsTemporal && uses.length > 0);
  if (!channelHasValidValues) return [];
  const parseEpoch = setup.requestsTemporal
    ? (value: unknown): number | null => parseTemporalBoundForConfig(value, setup)?.epochMs ?? null
    : (value: unknown): number | null => {
        const n = cellToNumber(value);
        return Number.isFinite(n) ? n : null;
      };
  const breakSemantics = parseMonotonicBinnedBounds(config.breaks, parseEpoch);
  if (breakSemantics === null) {
    return [
      {
        code: "scale-binned-breaks",
        path: `/scales/${channel}/breaks`,
        message: `The ${channel} boundaries must be finite and strictly increasing.`,
        fix: {
          description:
            "Provide 2+ strictly increasing boundaries that parse under the scale's parser.",
        },
      },
    ];
  }
  const domainSemantics = parseExplicitDomainBounds(config.domain, parseEpoch).bounds;
  if (domainSemantics === null) return [];
  const first = breakSemantics[0]!;
  const last = breakSemantics.at(-1)!;
  if (domainSemantics[0] === first && domainSemantics[1] === last) return [];
  return [
    {
      code: "scale-binned-domain",
      path: `/scales/${channel}/domain`,
      message: `The ${channel} binned domain must match its first and last boundaries.`,
      fix: { description: "Set domain to the first and last break values, or omit domain." },
    },
  ];
}

/** Post-layer color/fill scale type compatibility against collected field uses. */
export function checkColorScaleDataCompatibility(input: {
  scales: Record<string, unknown> | undefined;
  evidenceOf: (use: ChannelFieldUse) => FieldEvidenceEntry | undefined;
  colorFields: Record<"color" | "fill", ChannelFieldUse[]>;
  /** Scaled constants (`{ value, scale: true }`) included in runtime domain training. */
  colorScaledConstants?: Record<"color" | "fill", readonly unknown[]>;
}): SpecError[] {
  const { scales, evidenceOf, colorFields } = input;
  const colorScaledConstants = input.colorScaledConstants ?? { color: [], fill: [] };
  const errors: SpecError[] = [];

  for (const channel of COLOR_CHANNELS) {
    const config = scales?.[channel] as ColorScaleSpec | undefined;
    const effectiveType = configuredColorScaleType(config);

    errors.push(
      ...manualColorRangeErrors({
        channel,
        config,
        effectiveType,
        uses: colorFields[channel],
        constants: colorScaledConstants[channel],
        evidenceOf,
      }),
    );

    const inferredFromSequentialScheme =
      config?.type === undefined &&
      config?.range === undefined &&
      config?.scheme !== undefined &&
      SEQUENTIAL_SCHEMES.has(config.scheme);
    if (effectiveType !== "sequential" && effectiveType !== "binned") continue;

    const setup = extractScaleTemporalConfig(config);
    const recovery = evaluateTemporalCensorRecovery({
      config,
      setup,
      uses: colorFields[channel],
      constants: colorScaledConstants[channel],
      evidenceOf,
    });
    // Runtime collects all channel values into one temporal column; a kind
    // conflict (sibling field or scaled constant) throws color-temporal-kind.
    const conflictError = colorChannelKindConflictError(channel, setup, recovery);
    if (conflictError !== null) errors.push(conflictError);

    errors.push(
      ...colorBinnedBoundsErrors({
        channel,
        config,
        effectiveType,
        setup,
        recovery,
        uses: colorFields[channel],
      }),
    );

    for (const use of colorFields[channel]) {
      errors.push(
        ...colorFieldErrors({
          channel,
          config,
          effectiveType,
          inferredFromSequentialScheme,
          setup,
          recovery,
          use,
          evidenceOf,
        }),
      );
    }
  }
  return errors;
}

function colorChannelKindConflictError(
  channel: "color" | "fill",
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
    path: `/scales/${channel}`,
    message: `scales.${channel} requests temporal kind "${setup.temporalKind}" but a channel value parses as "${recovery.conflictingKind}".`,
    fix: {
      description: `Use ${setup.temporalKind} values for every color mapping and scaled constant, or set temporalKind to "${recovery.conflictingKind}".`,
    },
  };
}
