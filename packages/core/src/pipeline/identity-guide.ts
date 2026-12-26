/**
 * Downstream guide-override and forced-identity legend helpers.
 *
 * Keeps `config.guide` and `normalized.guides` out of scale training so
 * `PlotLook` can toggle forced identity legends and band-axis overrides
 * without retraining scales or reading raw table rows.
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
import { effectiveGuide, type LegendResolutionItem } from "./guide-config.js";
import { numericOutputValid } from "./scale-style-numeric-helpers.js";
import type { LayerFrame, ResolvedColorScale } from "./types.js";

type NonPositionAesthetic = "color" | "fill" | StyleAesthetic;

const POINT_SHAPE_SET = new Set<string>(POINT_SHAPE_NAMES);
const LINETYPE_SET = new Set<string>(LINETYPE_NAMES);

/**
 * Apply top-level axis guide overrides onto a shallow copy of `scalesConfig`
 * without mutating the trained run's config. Non-position guide overrides are
 * merged directly by `effectiveGuide` during legend preparation.
 */
export function resolveLayoutScalesConfig(
  scalesConfig: NonNullable<PortableSpec["scales"]>,
  guides: PortableSpec["guides"],
): NonNullable<PortableSpec["scales"]> {
  if (guides === undefined) return scalesConfig;
  let next: NonNullable<PortableSpec["scales"]> | undefined;
  for (const aesthetic of ["x", "y"] as const) {
    const top = guides[aesthetic];
    if (top?.type !== "axis") continue;
    const scale = scalesConfig[aesthetic];
    if (scale === undefined) continue;
    const local = scale.guide;
    const localBandGuide =
      typeof local === "object" && local !== null && !("type" in local)
        ? (local as { mode?: string })
        : undefined;
    const topOverridesBandLayout =
      top.collision !== undefined || (localBandGuide?.mode === "off" && top.showLabels === true);
    if (!topOverridesBandLayout) continue;
    const { guide: _guide, ...withoutBandGuide } = scale;
    next ??= { ...scalesConfig };
    next[aesthetic] = withoutBandGuide;
  }
  return next ?? scalesConfig;
}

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

export function resolveIdentityColorLegendItem(input: {
  aesthetic: "color" | "fill";
  resolved: ResolvedColorScale | null;
  fallback: LegendResolutionItem;
  frames: readonly LayerFrame[];
  scales: NonNullable<PortableSpec["scales"]>;
  guides: PortableSpec["guides"];
}): LegendResolutionItem {
  const { aesthetic, resolved, fallback, frames, scales, guides } = input;
  if (resolved === null || resolved.kind !== "identity") return fallback;
  if (!isForcedIdentityGuide(aesthetic, scales, guides)) return { input: null, plan: null };
  const values = collectIdentityFrameValues(aesthetic, frames);
  const domain = uniqueByKey(values, isValidIdentityColor);
  if (domain.length === 0) return { input: null, plan: null };
  const { scale } = resolved;
  const labels = disambiguatedLabels(domain);
  const entries = domain.map((value, index) =>
    Object.freeze({
      value,
      label: labels[index]!,
      color: scale.colorOf(value) ?? scale.unknownValue,
    }),
  );
  return {
    input: {
      kind: "discrete",
      scale: aesthetic,
      title: "",
      domain,
      firstSeen: values,
      colorOf: (value: unknown) => scale.colorOf(value),
    },
    plan: Object.freeze({
      type: "discrete" as const,
      id: `guide:${aesthetic}`,
      aesthetic,
      scaleType: "identity" as const,
      title: "",
      domain: Object.freeze([...domain]),
      entries: Object.freeze(entries),
      naValue: scale.naValue,
      unknownValue: scale.unknownValue,
    }),
  };
}

export function resolveIdentityStyleLegendItem(input: {
  aesthetic: StyleAesthetic;
  resolved: ResolvedStyleScale | null;
  fallback: LegendResolutionItem;
  frames: readonly LayerFrame[];
  scales: NonNullable<PortableSpec["scales"]>;
  guides: PortableSpec["guides"];
}): LegendResolutionItem {
  const { aesthetic, resolved, fallback, frames, scales, guides } = input;
  if (resolved === null || resolved.kind !== "identity") return fallback;
  if (!isForcedIdentityGuide(aesthetic, scales, guides)) return { input: null, plan: null };
  const values = collectIdentityFrameValues(aesthetic, frames);
  const accept = (value: CellValue): value is CellValue => {
    if (aesthetic === "shape") return typeof value === "string" && POINT_SHAPE_SET.has(value);
    if (aesthetic === "linetype") return typeof value === "string" && LINETYPE_SET.has(value);
    return typeof value === "number" && numericOutputValid(aesthetic, value);
  };
  const domain = uniqueByKey(values, accept);
  if (domain.length === 0) return { input: null, plan: null };
  const { scale } = resolved;
  const labels = disambiguatedLabels(domain);
  const entries = domain.map((value, index) =>
    Object.freeze({
      value,
      label: labels[index]!,
      [aesthetic]: scale.valueOf(value),
    }),
  );
  return {
    input: {
      kind: "discrete",
      scale: aesthetic,
      title: "",
      domain,
      firstSeen: values,
      keyOf: (value: unknown) => ({ [aesthetic]: scale.valueOf(value) }),
    },
    plan: Object.freeze({
      type: "discrete" as const,
      id: `guide:${aesthetic}`,
      aesthetic,
      scaleType: "identity" as const,
      title: "",
      domain: Object.freeze([...domain]),
      entries: Object.freeze(entries),
      naValue: scale.naValue,
      unknownValue: scale.unknownValue,
    }),
  };
}
