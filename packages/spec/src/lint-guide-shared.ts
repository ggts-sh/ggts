/**
 * Shared guide-visibility, channel-resolution, and discrete-domain helpers
 * for guide spec-lint rules (`lint-guide-rules.ts`, `lint-guide-parallel.ts`).
 */
import type { Aes, ChannelName } from "./schema.js";
import { LINETYPE_NAMES, POINT_SHAPE_NAMES } from "./schema-names.js";
import { configuredColorScaleType } from "./scale-color-helpers.js";
import {
  effectiveChannel,
  type FieldEvidenceEntry,
  type FieldEvidenceMap,
  type ProfileFieldType,
} from "./validate-data.js";
import { hasGeomIntercepts } from "./validate-structure-layer-rule.js";
import { isRecord } from "./validate-structure-layer-shared.js";

export const LEGEND_LABEL_CHANNELS = ["color", "fill", "shape", "linetype"] as const;
export type LegendLabelChannel = (typeof LEGEND_LABEL_CHANNELS)[number];

const DISCRETE_FIELD_TYPES: ReadonlySet<ProfileFieldType> = new Set(["nominal", "ordinal"]);

const FILL_ONLY_GEOMS: ReadonlySet<string> = new Set([
  "bar",
  "col",
  "area",
  "boxplot",
  "density",
  "raster",
  "histogram",
]);

const POINT_SHAPE_SET: ReadonlySet<string> = new Set(POINT_SHAPE_NAMES);
const LINETYPE_SET: ReadonlySet<string> = new Set(LINETYPE_NAMES);
const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export interface GuideChannelContext {
  layers: readonly unknown[];
  plotAes: Aes | undefined;
  layerEvidence: readonly (FieldEvidenceMap | null)[] | undefined;
  plotEvidence: FieldEvidenceMap | null;
}

export function normalizeHexColor(raw: string): string {
  const match = HEX_COLOR_RE.exec(raw);
  if (match === null) return raw.toLowerCase();
  const digits = match[1]!.toLowerCase();
  return digits.length === 3
    ? `#${digits[0]}${digits[0]}${digits[1]}${digits[1]}${digits[2]}${digits[2]}`
    : `#${digits}`;
}

export function isValidIdentityValue(channel: LegendLabelChannel, value: unknown): boolean {
  if (typeof value !== "string") return false;
  if (channel === "color" || channel === "fill") return HEX_COLOR_RE.test(value);
  return channel === "shape" ? POINT_SHAPE_SET.has(value) : LINETYPE_SET.has(value);
}

export function encodeDomainKey(value: unknown): string {
  if (typeof value === "string") return `s:${value}`;
  if (typeof value === "number") return `n:${Object.is(value, -0) ? "-0" : String(value)}`;
  if (typeof value === "boolean") return `b:${String(value)}`;
  if (typeof value === "bigint") return `bi:${value.toString()}`;
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  try {
    return `o:${JSON.stringify(value) ?? ""}`;
  } catch {
    return "o:[unserializable]";
  }
}

export function guideSuppressionPath(
  channel: string,
  guides: Record<string, unknown> | undefined,
  scales: Record<string, unknown> | undefined,
): string | null {
  const top = guides?.[channel];
  if (isRecord(top)) {
    return top["type"] === "none" ? `/guides/${channel}` : null;
  }
  const scaleEntry = scales?.[channel];
  const local = isRecord(scaleEntry) && isRecord(scaleEntry["guide"]) ? scaleEntry["guide"] : null;
  return local?.["type"] === "none" ? `/scales/${channel}/guide` : null;
}

function effectiveLayerPlotAes(
  layer: Record<string, unknown>,
  plotAes: Aes | undefined,
): Aes | undefined {
  const geom = typeof layer["geom"] === "string" ? layer["geom"] : "";
  const intercepts =
    (geom === "hline" || geom === "vline" || geom === "rule") && hasGeomIntercepts(geom, layer);
  return geom === "abline" || intercepts ? undefined : plotAes;
}

export function effectiveLayerChannel(
  layer: Record<string, unknown>,
  plotAes: Aes | undefined,
  channel: ChannelName,
): Exclude<Aes[ChannelName], null | undefined> | undefined {
  const geom = typeof layer["geom"] === "string" ? layer["geom"] : "";
  if (channel === "color" && FILL_ONLY_GEOMS.has(geom)) return undefined;
  const layerAes = isRecord(layer["aes"]) ? (layer["aes"] as Aes) : undefined;
  return effectiveChannel(effectiveLayerPlotAes(layer, plotAes), layerAes, channel);
}

export function effectiveNonPositionGuide(
  channel: string,
  guides: Record<string, unknown> | undefined,
  scales: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  const scaleEntry = scales?.[channel];
  const local =
    isRecord(scaleEntry) && isRecord(scaleEntry["guide"]) ? scaleEntry["guide"] : undefined;
  const top = isRecord(guides?.[channel]) ? guides[channel] : undefined;
  if (local === undefined && top === undefined) return undefined;
  if (top === undefined) return local;
  if (local === undefined || local["type"] !== top["type"]) return top;
  const localTheme = isRecord(local["theme"]) ? local["theme"] : undefined;
  const topTheme = isRecord(top["theme"]) ? top["theme"] : undefined;
  return {
    ...local,
    ...top,
    ...(local["type"] !== "none" &&
      top["type"] !== "none" &&
      (localTheme !== undefined || topTheme !== undefined) && {
        theme: { ...localTheme, ...topTheme },
      }),
  };
}

export function resolveChannelScaleType(
  channel: LegendLabelChannel,
  scaleConfig: Record<string, unknown> | undefined,
): string | undefined {
  if (scaleConfig === undefined) return undefined;
  if (channel === "color" || channel === "fill") return configuredColorScaleType(scaleConfig);
  return typeof scaleConfig["type"] === "string" ? scaleConfig["type"] : undefined;
}

/** Look up field evidence for a layer without falling back across unresolved runtime layer data. */
export function fieldInfoForLayer(
  field: string,
  layerIndex: number,
  ctx: GuideChannelContext,
): FieldEvidenceEntry | undefined {
  const map = ctx.layerEvidence === undefined ? ctx.plotEvidence : ctx.layerEvidence[layerIndex];
  return map?.get(field);
}

export function hasDiscreteLayerEvidence(
  channel: LegendLabelChannel,
  ctx: GuideChannelContext,
  options: { allowScaledConstant: boolean; assumeDiscreteWithoutEvidence: boolean },
): boolean {
  for (let i = 0; i < ctx.layers.length; i++) {
    const layer = ctx.layers[i];
    if (!isRecord(layer)) continue;
    const mapped = effectiveLayerChannel(layer, ctx.plotAes, channel);
    if (!isRecord(mapped)) continue;
    if (options.allowScaledConstant && "value" in mapped && mapped.scale === true) return true;
    if ("field" in mapped && typeof mapped.field === "string") {
      const info = fieldInfoForLayer(mapped.field, i, ctx);
      if (info === undefined) {
        if (options.assumeDiscreteWithoutEvidence) return true;
        continue;
      }
      if (info.type !== null && DISCRETE_FIELD_TYPES.has(info.type)) return true;
    }
  }
  return false;
}

function appendUniqueKeys(
  values: readonly unknown[],
  seen: Set<string>,
  keys: string[],
  filter: (value: unknown) => boolean,
): void {
  const seenValues = new Set<unknown>();
  for (const value of values) {
    // A set does not separate -0 from 0, but their keys differ.
    if (seenValues.has(value) && value !== 0) continue;
    seenValues.add(value);
    if (!filter(value)) continue;
    const encoded = encodeDomainKey(value);
    if (!seen.has(encoded)) {
      seen.add(encoded);
      keys.push(encoded);
    }
  }
}

/** Resolve effective discrete legend domain keys matching core's pinned/trained/identity domain. */
export function effectiveDomainKeys(
  channel: LegendLabelChannel,
  scaleConfig: Record<string, unknown> | undefined,
  scaleType: string | undefined,
  ctx: GuideChannelContext,
): string[] | null {
  if (
    scaleType !== "binned" &&
    scaleType !== "identity" &&
    Array.isArray(scaleConfig?.["domain"]) &&
    scaleConfig["domain"].length > 0
  ) {
    const seen = new Set<string>();
    const keys: string[] = [];
    appendUniqueKeys(scaleConfig["domain"], seen, keys, () => true);
    return keys;
  }

  const acceptValue =
    scaleType === "identity"
      ? (value: unknown) => isValidIdentityValue(channel, value)
      : (value: unknown) => value !== null;
  const seen = new Set<string>();
  const seenColumns = new Set<readonly unknown[]>();
  const keys: string[] = [];
  let sawEvidence = false;

  for (let i = 0; i < ctx.layers.length; i++) {
    const layer = ctx.layers[i];
    if (!isRecord(layer)) continue;
    const mapped = effectiveLayerChannel(layer, ctx.plotAes, channel);
    if (!isRecord(mapped)) continue;
    if ("value" in mapped && mapped.scale === true) {
      sawEvidence = true;
      appendUniqueKeys([mapped.value], seen, keys, acceptValue);
      continue;
    }
    if (!("field" in mapped) || typeof mapped.field !== "string") continue;
    const info = fieldInfoForLayer(mapped.field, i, ctx);
    if (info === undefined || info.values === null) continue;
    sawEvidence = true;
    if (seenColumns.has(info.values)) continue;
    seenColumns.add(info.values);
    appendUniqueKeys(info.values, seen, keys, acceptValue);
  }
  return sawEvidence ? keys : null;
}

export function isDiscreteGuideVisible(input: {
  channel: LegendLabelChannel;
  guides: Record<string, unknown> | undefined;
  scales: Record<string, unknown> | undefined;
  scaleType: string | undefined;
  effectiveDomain: readonly string[] | null;
}): boolean {
  const { channel, guides, scales, scaleType, effectiveDomain } = input;
  if (guideSuppressionPath(channel, guides, scales) !== null) return false;
  const guide = effectiveNonPositionGuide(channel, guides, scales);
  if (guide?.["type"] === "colorbar" || guide?.["type"] === "colorsteps") return false;
  if (scaleType === "identity") {
    if (guide?.["force"] !== true) return false;
    return effectiveDomain === null || effectiveDomain.length > 0;
  }
  if (
    scaleType === "manual" &&
    effectiveDomain !== null &&
    effectiveDomain.length < 2 &&
    guide?.["force"] !== true
  ) {
    return false;
  }
  return true;
}
