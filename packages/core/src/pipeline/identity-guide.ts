/**
 * Downstream forced-identity legend synthesis.
 *
 * Keeps `config.guide` and `normalized.guides` out of scale training so
 * `PlotLook` can toggle forced identity legends without retraining scales or
 * reading raw table rows.
 */
import {
  LINETYPE_NAMES,
  POINT_SHAPE_NAMES,
  type PortableSpec,
  type StyleAesthetic,
} from "@ggts-sh/spec";

import { disambiguatedLabels } from "../domain-labels.js";
import { normalizeColor } from "../scales/normalize-color.js";
import { encodeKey } from "../scales/state.js";
import type { ResolvedStyleScale } from "../scales/style.js";
import type { CellValue } from "../table.js";

import { styleFrameValues } from "./geometry-style.js";
import {
  effectiveGuide,
  type LegendResolutionItem,
  type NonPositionAesthetic,
} from "./guide-config.js";
import { numericOutputValid } from "./scale-style-numeric-helpers.js";
import type { LayerFrame, ResolvedColorScale } from "./types.js";

const POINT_SHAPE_SET = new Set<string>(POINT_SHAPE_NAMES);
const LINETYPE_SET = new Set<string>(LINETYPE_NAMES);

function isForcedIdentityGuide(
  aesthetic: NonPositionAesthetic,
  scales: NonNullable<PortableSpec["scales"]>,
  guides: PortableSpec["guides"],
): boolean {
  const guide = effectiveGuide(aesthetic, "legend", scales, guides);
  return guide.type === "legend" && guide.force === true;
}

function collectIdentityFrameValues(
  aesthetic: NonPositionAesthetic,
  frames: readonly LayerFrame[],
): CellValue[] {
  const values: CellValue[] = [];
  for (const frame of frames) {
    const channel = frame.binding[aesthetic];
    const mapped =
      aesthetic === "color"
        ? frame.colorValues
        : aesthetic === "fill"
          ? frame.fillValues
          : styleFrameValues(frame, aesthetic);
    if (mapped !== null && (channel.field !== null || (channel.statColumn ?? null) !== null)) {
      for (let i = 0; i < mapped.length; i++) values.push(mapped[i]!);
    }
    if (channel.scaledConstant !== null) values.push(channel.scaledConstant);
  }
  return values;
}

function uniqueByKey<T extends CellValue>(
  values: readonly CellValue[],
  accept: (value: CellValue) => value is T,
): T[] {
  const seen = new Set<string>();
  const domain: T[] = [];
  for (const value of values) {
    if (!accept(value)) continue;
    const key = encodeKey(value);
    if (seen.has(key)) continue;
    seen.add(key);
    domain.push(value);
  }
  return domain;
}

function isValidIdentityColor(value: CellValue): value is string {
  if (typeof value !== "string") return false;
  try {
    normalizeColor(value);
    return true;
  } catch {
    return false;
  }
}

export interface IdentityGuideContext {
  readonly frames: readonly LayerFrame[];
  readonly scales: NonNullable<PortableSpec["scales"]>;
  readonly guides: PortableSpec["guides"];
}

function buildIdentityLegendItem<T extends CellValue>(input: {
  aesthetic: NonPositionAesthetic;
  context: IdentityGuideContext;
  accept: (value: CellValue) => value is T;
  naValue: string | number;
  unknownValue: string | number;
  makeEntry: (value: T, label: string) => Readonly<Record<string, unknown>>;
  legendHooks:
    | { colorOf: (value: unknown) => string | undefined }
    | { keyOf: (value: unknown) => Record<string, unknown> };
}): LegendResolutionItem {
  const { aesthetic, context, accept, naValue, unknownValue, makeEntry, legendHooks } = input;
  if (!isForcedIdentityGuide(aesthetic, context.scales, context.guides)) {
    return { input: null, plan: null };
  }
  const values = collectIdentityFrameValues(aesthetic, context.frames);
  const domain = uniqueByKey(values, accept);
  if (domain.length === 0) return { input: null, plan: null };
  const labels = disambiguatedLabels(domain);
  const entries = domain.map((value, index) => Object.freeze(makeEntry(value, labels[index]!)));
  return {
    input: {
      kind: "discrete",
      scale: aesthetic,
      title: "",
      domain,
      firstSeen: values,
      ...legendHooks,
    },
    plan: Object.freeze({
      type: "discrete" as const,
      id: `guide:${aesthetic}`,
      aesthetic,
      scaleType: "identity" as const,
      title: "",
      domain: Object.freeze([...domain]),
      entries: Object.freeze(entries as never),
      naValue,
      unknownValue,
    }),
  };
}

export function resolveIdentityColorLegendItem(
  aesthetic: "color" | "fill",
  resolved: ResolvedColorScale | null,
  fallback: LegendResolutionItem,
  context: IdentityGuideContext,
): LegendResolutionItem {
  if (resolved === null || resolved.kind !== "identity") return fallback;
  const { scale } = resolved;
  return buildIdentityLegendItem({
    aesthetic,
    context,
    accept: isValidIdentityColor,
    naValue: scale.naValue,
    unknownValue: scale.unknownValue,
    makeEntry: (value, label) => ({
      value,
      label,
      color: scale.colorOf(value) ?? scale.unknownValue,
    }),
    legendHooks: { colorOf: (value: unknown) => scale.colorOf(value) },
  });
}

export function resolveIdentityStyleLegendItem(
  aesthetic: StyleAesthetic,
  resolved: ResolvedStyleScale | null,
  fallback: LegendResolutionItem,
  context: IdentityGuideContext,
): LegendResolutionItem {
  if (resolved === null || resolved.kind !== "identity") return fallback;
  const { scale } = resolved;
  const accept = (value: CellValue): value is CellValue => {
    if (aesthetic === "shape") return typeof value === "string" && POINT_SHAPE_SET.has(value);
    if (aesthetic === "linetype") return typeof value === "string" && LINETYPE_SET.has(value);
    return typeof value === "number" && numericOutputValid(aesthetic, value);
  };
  return buildIdentityLegendItem({
    aesthetic,
    context,
    accept,
    naValue: scale.naValue,
    unknownValue: scale.unknownValue,
    makeEntry: (value, label) => ({ value, label, [aesthetic]: scale.valueOf(value) }),
    legendHooks: { keyOf: (value: unknown) => ({ [aesthetic]: scale.valueOf(value) }) },
  });
}
