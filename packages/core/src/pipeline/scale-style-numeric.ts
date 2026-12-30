/** Numeric style scales: size / linewidth / alpha (identity, sequential, binned, ordinal, manual). */
import type { StyleScale } from "../scales/style.js";
import type { ScaleState } from "../scales/state.js";
import type { CellValue } from "../table.js";

import { identityStyleLegend } from "./identity-guide.js";
import { discreteStyleResolution } from "./scale-style-discrete.js";
import type { NumericStyleAesthetic, StyleResolution } from "./scale-style-types.js";
import type { NumericStyleConfig } from "./scale-style-values.js";
import type { PipelineWarning } from "./types.js";
import {
  NUMERIC_DEFAULT_RANGE,
  numericFallback,
  numericMappedValue,
  numericOutputValid,
} from "./scale-style-numeric-helpers.js";
import { numericSequentialResolution } from "./scale-style-numeric-sequential.js";

function numericIdentityResolution(input: {
  aesthetic: NumericStyleAesthetic;
  values: readonly CellValue[];
  config: NumericStyleConfig | undefined;
  warnings: PipelineWarning[];
}): StyleResolution {
  const { aesthetic, values, config, warnings } = input;
  const unknownCount = values.filter(
    (value) =>
      value !== null &&
      !numericOutputValid(aesthetic, typeof value === "number" ? value : Number.NaN),
  ).length;
  if (unknownCount > 0) {
    warnings.push({
      code: "style-unknown-values",
      message: `${String(unknownCount)} ${aesthetic} value(s) use the unknown style.`,
    });
  }
  const fallback = numericFallback(aesthetic, config);
  const scale: StyleScale = Object.freeze({
    aesthetic,
    type: "identity" as const,
    domain: Object.freeze([]),
    naValue: fallback.naValue,
    unknownValue: fallback.unknownValue,
    valueOf(value: unknown): number {
      if (value === null || value === undefined) return fallback.naValue;
      const number = typeof value === "number" ? value : Number.NaN;
      return numericOutputValid(aesthetic, number) ? number : fallback.unknownValue;
    },
  });
  return {
    aesthetic,
    resolved: { kind: "identity", scale },
    legendInput: null,
    guidePlan: null,
    state: null,
    identityLegend: identityStyleLegend(aesthetic, scale),
  };
}

function numericStyleRange(
  aesthetic: NumericStyleAesthetic,
  config: NumericStyleConfig | undefined,
): number[] {
  const defaultRange = NUMERIC_DEFAULT_RANGE[aesthetic];
  const range = [
    ...(config?.range ??
      Array.from({ length: 5 }, (_, index) =>
        numericMappedValue(aesthetic, index / 4, defaultRange, config?.sizeUnit),
      )),
  ];
  if (config?.reverse === true) range.reverse();
  return range;
}

function resolveNonIdentityNumericStyleScale(input: {
  aesthetic: NumericStyleAesthetic;
  values: readonly CellValue[];
  catalog: readonly CellValue[];
  anyDiscrete: boolean;
  anyIndexable: boolean;
  nonInteractiveValues?: readonly CellValue[];
  config: NumericStyleConfig | undefined;
  prevState: ScaleState | null;
  warnings: PipelineWarning[];
}): StyleResolution {
  const {
    aesthetic,
    values,
    catalog,
    anyDiscrete,
    anyIndexable,
    nonInteractiveValues,
    config,
    prevState,
    warnings,
  } = input;
  const type = config?.type ?? (anyDiscrete ? "ordinal" : "sequential");
  const range = numericStyleRange(aesthetic, config);
  const fallback = numericFallback(aesthetic, config);
  return discreteStyleResolution({
    aesthetic,
    kind: type === "manual" ? "manual" : "ordinal",
    values:
      type === "manual"
        ? (config?.domain ?? (catalog.length > 0 ? catalog : values))
        : catalog.length > 0
          ? catalog
          : values,
    observedValues: values,
    range,
    ...(config?.domain !== undefined && { domain: config.domain }),
    ...(config?.domainMode !== undefined && { domainMode: config.domainMode }),
    ...(config?.onExhaust !== undefined && { onExhaust: config.onExhaust }),
    naValue: fallback.naValue,
    unknownValue: fallback.unknownValue,
    indexable: anyIndexable,
    ...(nonInteractiveValues !== undefined && { nonInteractiveValues }),
    prevState,
    warnings,
  });
}

export function resolveNumericStyleScale(input: {
  aesthetic: NumericStyleAesthetic;
  values: readonly CellValue[];
  catalog: readonly CellValue[];
  anyDiscrete: boolean;
  anyIndexable: boolean;
  nonInteractiveValues?: readonly CellValue[];
  config: NumericStyleConfig | undefined;
  prevState: ScaleState | null;
  warnings: PipelineWarning[];
}): StyleResolution {
  const { aesthetic, values, anyDiscrete, config, warnings } = input;
  const type = config?.type ?? (anyDiscrete ? "ordinal" : "sequential");
  if (type === "identity") {
    return numericIdentityResolution({
      aesthetic,
      values,
      config,
      warnings,
    });
  }
  if (type === "sequential" || type === "binned") {
    return numericSequentialResolution({
      aesthetic,
      kind: type,
      values,
      config,
      warnings,
    });
  }
  return resolveNonIdentityNumericStyleScale(input);
}
