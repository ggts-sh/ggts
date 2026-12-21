/** Binned color/fill scale family (colorsteps over transformed semantic bins). */
import type { ColorScaleSpec } from "@ggts-sh/spec";

import type { EditionDefaults } from "../editions.js";
import { normalizeColor, rampColor, VIRIDIS_RAMP_10 } from "../scales/color.js";
import type { BinnedColorScale } from "../scales/non-position-color.js";
import { finiteExtent } from "../scales/train.js";
import { scaleTransform } from "../scales/transform.js";
import type { CellValue } from "../table.js";

import { binnedTransformedValue, findBreakBinIndex } from "./scale-color-binned-core.js";
import { fallbackColors, warnUnknownColors } from "./scale-color-family-helpers.js";
import { resolveSequentialRange } from "./scale-color-sequential-domain.js";
import { minAdjacentWidth, resolveBinnedLegendFormat } from "./scale-color-sequential-format.js";
import type { ColorResolution } from "./scale-color-types.js";
import { resolveColorValueView } from "./scale-color-values.js";
import { PipelineError, type PipelineWarning } from "./types.js";

const DEFAULT_BIN_COUNT = 5;

export function resolveBinnedColorScale(input: {
  name: "color" | "fill";
  values: readonly CellValue[];
  catalogValues?: readonly CellValue[];
  config: ColorScaleSpec;
  legendTitle: string;
  warnings: PipelineWarning[];
  editionDefaults: EditionDefaults;
}): ColorResolution {
  const { name, values, config, legendTitle, warnings, editionDefaults } = input;
  const trainingValues =
    input.catalogValues !== undefined && input.catalogValues.length > 0
      ? input.catalogValues
      : values;
  const view = resolveColorValueView({ name, values: trainingValues, config, warnings });
  const { transformName, transform, domain, breaks, transformedBreaks } = prepareBinnedDomain(
    name,
    config,
    view,
  );
  const binCount = breaks.length - 1;
  const configuredRange = resolveSequentialRange(config, editionDefaults) ?? VIRIDIS_RAMP_10;
  const normalizedRange = configuredRange.map((color) => normalizeColor(color));
  const colors = resolveBinnedColors(normalizedRange, binCount, config.reverse === true);
  const { naValue, unknownValue } = fallbackColors(config);
  const transformedOf = (semantic: number): number | undefined =>
    binnedTransformedValue(config.oob, domain, transform, semantic);
  const binIndexOf = (value: unknown): number | undefined => {
    if (value === null || value === undefined) return undefined;
    const semantic = view.semanticOf(value);
    if (semantic === undefined || !Number.isFinite(semantic)) return undefined;
    const transformed = transformedOf(semantic);
    return transformed === undefined
      ? undefined
      : findBreakBinIndex(transformedBreaks, transformed);
  };
  const scale: BinnedColorScale = Object.freeze({
    type: "binned" as const,
    domain,
    transformedDomain: [transformedBreaks[0]!, transformedBreaks.at(-1)!] as [number, number],
    transform: transformName,
    reverse: config.reverse === true,
    breaks: Object.freeze([...breaks]),
    transformedBreaks: Object.freeze(transformedBreaks),
    colors: Object.freeze(colors),
    naValue,
    unknownValue,
    ...(view.temporalKind !== null &&
      view.temporalKind !== "time" && { temporalKind: view.temporalKind }),
    binIndexOf,
    colorOf(value: unknown): string | undefined {
      if (value === null || value === undefined) return naValue;
      const index = binIndexOf(value);
      return index === undefined ? unknownValue : colors[index]!;
    },
  });
  warnUnknownColors(
    name,
    countUnknownBinnedValues(
      values,
      (value) => view.semanticOf(value),
      transformedOf,
      trainingValues === values ? view.semantic : undefined,
    ),
    warnings,
  );
  const formatStep = minAdjacentWidth(breaks);
  const formatter = resolveBinnedLegendFormat({
    domain,
    temporalKind: view.temporalKind,
    config,
    name,
    warnings,
    ...(formatStep !== undefined && { formatStep }),
  });
  const steps = breaks.slice(0, -1).map((lower, index) =>
    Object.freeze({
      lower,
      upper: breaks[index + 1]!,
      lowerInclusive: true as const,
      upperInclusive: index === binCount - 1,
      label: `${formatter.label(lower)}–${formatter.label(breaks[index + 1]!)}`,
      color: colors[index]!,
    }),
  );
  return {
    resolved: { kind: "binned", scale },
    legendInput: {
      kind: "steps",
      scale: name,
      title: legendTitle,
      entries: steps.map(({ label, color, lower, upper, upperInclusive }) => ({
        value: lower,
        lower,
        upper,
        upperInclusive,
        label,
        color,
      })),
    },
    guidePlan: Object.freeze({
      type: "colorsteps" as const,
      id: `guide:${name}`,
      aesthetic: name,
      title: legendTitle,
      domain: Object.freeze([...domain] as [number, number]),
      transformedDomain: Object.freeze([...scale.transformedDomain] as [number, number]),
      transform: transformName,
      temporalKind: view.temporalKind,
      direction: config.reverse === true ? ("descending" as const) : ("ascending" as const),
      steps: Object.freeze(steps),
      naValue,
      unknownValue,
    }),
    state: null,
  };
}

type BinnedValueView = ReturnType<typeof resolveColorValueView>;

function configuredBinnedDomain(
  name: "color" | "fill",
  config: ColorScaleSpec,
  view: BinnedValueView,
  extent: [number, number] | null,
): [number, number] | null {
  const configuredDomain = config.domain;
  const mappedDomain =
    configuredDomain?.length === 2
      ? ([view.semanticOf(configuredDomain[0]), view.semanticOf(configuredDomain[1])] as const)
      : undefined;
  if (
    configuredDomain !== undefined &&
    (mappedDomain?.[0] === undefined || mappedDomain[1] === undefined)
  ) {
    throw new PipelineError(
      "color-binned-domain",
      `/scales/${name}/domain`,
      `The ${name} binned domain must contain exactly two finite semantic values.`,
    );
  }
  return mappedDomain?.[0] !== undefined && mappedDomain[1] !== undefined
    ? [mappedDomain[0], mappedDomain[1]]
    : extent;
}

function parsedBinnedBreaks(
  name: "color" | "fill",
  config: ColorScaleSpec,
  view: BinnedValueView,
  domain: [number, number] | null,
): number[] {
  const breaks =
    config.breaks?.map((value) => view.semanticOf(value)).filter((value) => value !== undefined) ??
    [];
  if (config.breaks !== undefined && breaks.length !== config.breaks.length) {
    throw new PipelineError(
      "color-binned-breaks",
      `/scales/${name}/breaks`,
      `Every ${name} colorstep boundary must parse as a finite semantic value.`,
    );
  }
  if (
    breaks.length >= 2 &&
    domain !== null &&
    config.domain !== undefined &&
    (domain[0] !== breaks[0] || domain[1] !== breaks.at(-1))
  ) {
    throw new PipelineError(
      "color-binned-domain",
      `/scales/${name}/domain`,
      `The ${name} binned domain must match the first and last explicit colorstep boundaries.`,
    );
  }
  return breaks;
}

function prepareBinnedDomain(
  name: "color" | "fill",
  config: ColorScaleSpec,
  view: BinnedValueView,
): {
  transformName: ReturnType<typeof scaleTransform>["key"];
  transform: ReturnType<typeof scaleTransform>;
  domain: [number, number];
  breaks: number[];
  transformedBreaks: number[];
} {
  const transformName = config.transform ?? "identity";
  const transform = scaleTransform(transformName);
  const valid = Float64Array.from(view.semantic, (value) =>
    transform.valid(value) ? value : Number.NaN,
  );
  const extent = finiteExtent([valid]);
  let domain = configuredBinnedDomain(name, config, view, extent);
  let breaks = parsedBinnedBreaks(name, config, view, domain);
  if (breaks.length >= 2) domain = [breaks[0]!, breaks.at(-1)!];
  if (domain === null) {
    throw new PipelineError(
      "color-binned-empty",
      `/scales/${name}`,
      `No ${name} values are valid for the ${transformName} binned scale.`,
    );
  }
  const t0 = transform.forward(domain[0]);
  const t1 = transform.forward(domain[1]);
  if (!Number.isFinite(t0) || !Number.isFinite(t1) || t0 === t1) {
    throw new PipelineError(
      "color-binned-domain",
      `/scales/${name}/domain`,
      `The ${name} binned domain must contain two distinct values valid for ${transformName}.`,
    );
  }
  if (breaks.length === 0) {
    breaks = Array.from({ length: DEFAULT_BIN_COUNT + 1 }, (_, index) =>
      transform.inverse(t0 + ((t1 - t0) * index) / DEFAULT_BIN_COUNT),
    );
  }
  const transformedBreaks = breaks.map((value) => transform.forward(value));
  if (
    transformedBreaks.some((value) => !Number.isFinite(value)) ||
    transformedBreaks.some((value, index) => index > 0 && value <= transformedBreaks[index - 1]!)
  ) {
    throw new PipelineError(
      "color-binned-breaks",
      `/scales/${name}/breaks`,
      `The ${name} colorstep boundaries must be distinct and strictly increasing in ${transformName} space.`,
    );
  }
  return {
    transformName,
    transform,
    domain: [breaks[0]!, breaks.at(-1)!],
    breaks,
    transformedBreaks,
  };
}

function resolveBinnedColors(
  range: readonly string[],
  binCount: number,
  reverse: boolean,
): string[] {
  const colors =
    range.length === binCount
      ? [...range]
      : Array.from({ length: binCount }, (_, index) => rampColor(range, (index + 0.5) / binCount));
  return reverse ? colors.toReversed() : colors;
}

function countUnknownBinnedValues(
  values: readonly CellValue[],
  semanticOf: (value: CellValue) => number | undefined,
  transformedOf: (value: number) => number | undefined,
  semantic?: ArrayLike<number>,
): number {
  let unknownCount = 0;
  for (let index = 0; index < values.length; index++) {
    const value = values[index]!;
    if (value === null) continue;
    const numeric = semantic?.[index] ?? semanticOf(value);
    if (
      numeric === undefined ||
      !Number.isFinite(numeric) ||
      transformedOf(numeric) === undefined
    ) {
      unknownCount++;
    }
  }
  return unknownCount;
}
