/**
 * Unmerged parallel discrete guide lint rule: `unmerged-parallel-guides`.
 * Mirrors core's post-#2055 guide-merge contract so advisories fire only when
 * two visible discrete guides (color/fill + shape/linetype) fail to merge.
 */
import { STYLE_AESTHETIC_GEOMS } from "./capabilities.js";
import { humanizeFieldTitle } from "./humanize-field.js";
import type { SpecAdvisory } from "./lint.js";
import type { Aes } from "./schema.js";
import { LINETYPE_NAMES, POINT_SHAPE_NAMES } from "./schema-names.js";
import type { FieldEvidenceMap } from "./validate-data.js";
import { isRecord } from "./validate-structure-layer-shared.js";
import {
  effectiveDomainKeys,
  effectiveLayerChannel,
  effectiveNonPositionGuide,
  encodeDomainKey,
  type GuideChannelContext,
  hasDiscreteLayerEvidence,
  isDiscreteGuideVisible,
  normalizeHexColor,
  resolveChannelScaleType,
} from "./lint-guide-shared.js";

const PAINT_CHANNELS = ["color", "fill"] as const;
const STYLE_CHANNELS = ["shape", "linetype"] as const;
type PaintChannel = (typeof PAINT_CHANNELS)[number];
type StyleChannel = (typeof STYLE_CHANNELS)[number];
type ParallelChannel = PaintChannel | StyleChannel;

const DEFAULT_MISSING_COLOR = "#999999";

const GUIDE_THEME_KEYS = [
  "titleSize",
  "labelSize",
  "keyGap",
  "rowGap",
  "blockGap",
  "colorbarThickness",
  "colorbarLength",
] as const;

const GUIDE_SCALAR_PROPS: readonly (readonly [string, unknown])[] = [
  ["titlePosition", null],
  ["keySize", null],
  ["order", 0],
  ["collision", null],
  ["force", false],
];

function layerChannelSource(
  layer: Record<string, unknown>,
  plotAes: Aes | undefined,
  channel: ParallelChannel,
): string | null {
  const mapped = effectiveLayerChannel(layer, plotAes, channel);
  if (!isRecord(mapped)) return null;
  if ("field" in mapped && typeof mapped.field === "string" && mapped.field.length > 0) {
    return `field:${mapped.field}`;
  }
  if ("stat" in mapped && typeof mapped.stat === "string" && mapped.stat.length > 0) {
    return `stat:${mapped.stat}`;
  }
  if ("value" in mapped && mapped.scale === true) {
    return `constant:${encodeDomainKey(mapped.value)}`;
  }
  return null;
}

function geomAcceptsParallelChannel(channel: ParallelChannel, geom: string): boolean {
  if (channel === "color" || channel === "fill") return true;
  return (STYLE_AESTHETIC_GEOMS[channel] as readonly string[]).includes(geom);
}

function sourcesCompatible(
  paint: PaintChannel,
  secondary: StyleChannel,
  layers: readonly unknown[],
  plotAes: Aes | undefined,
): boolean {
  const paintSources: (string | null)[] = [];
  const styleSources: (string | null)[] = [];
  const geoms: string[] = [];

  for (const layer of layers) {
    if (!isRecord(layer)) continue;
    paintSources.push(layerChannelSource(layer, plotAes, paint));
    styleSources.push(layerChannelSource(layer, plotAes, secondary));
    geoms.push(typeof layer["geom"] === "string" ? layer["geom"] : "");
  }
  if (paintSources.every((source, index) => source === styleSources[index])) return true;

  const paintMapped = new Set(paintSources.filter((source): source is string => source !== null));
  const styleMapped = new Set(styleSources.filter((source): source is string => source !== null));
  if (paintMapped.size === 0 || styleMapped.size === 0) return false;

  for (let i = 0; i < geoms.length; i++) {
    const ps = paintSources[i]!;
    const ss = styleSources[i]!;
    if (ps === ss) continue;
    const geom = geoms[i]!;
    if (
      ss === null &&
      ps !== null &&
      !geomAcceptsParallelChannel(secondary, geom) &&
      styleMapped.has(ps)
    ) {
      continue;
    }
    if (
      ps === null &&
      ss !== null &&
      !geomAcceptsParallelChannel(paint, geom) &&
      paintMapped.has(ss)
    ) {
      continue;
    }
    return false;
  }
  return true;
}

function channelMappedFields(
  channel: ParallelChannel,
  layers: readonly unknown[],
  plotAes: Aes | undefined,
): string[] {
  const fields: string[] = [];
  const seen = new Set<string>();
  for (const layer of layers) {
    if (!isRecord(layer)) continue;
    const mapped = effectiveLayerChannel(layer, plotAes, channel);
    if (
      !isRecord(mapped) ||
      !("field" in mapped) ||
      typeof mapped.field !== "string" ||
      mapped.field.length === 0 ||
      seen.has(mapped.field)
    ) {
      continue;
    }
    seen.add(mapped.field);
    fields.push(mapped.field);
  }
  return fields;
}

function channelDiscreteStatus(
  channel: ParallelChannel,
  scaleType: string | undefined,
  ctx: GuideChannelContext,
): { eligible: boolean; confirmedDiscrete: boolean } {
  if (scaleType === "sequential") return { eligible: false, confirmedDiscrete: false };
  if (scaleType === "ordinal" || scaleType === "manual" || scaleType === "identity") {
    return { eligible: true, confirmedDiscrete: true };
  }
  if (scaleType === "binned") {
    const isStyle = channel === "shape" || channel === "linetype";
    return { eligible: isStyle, confirmedDiscrete: isStyle };
  }
  if (channel === "shape" || channel === "linetype") {
    return { eligible: true, confirmedDiscrete: true };
  }
  const confirmed = hasDiscreteLayerEvidence(channel, ctx, {
    allowScaledConstant: false,
    assumeDiscreteWithoutEvidence: false,
  });
  if (confirmed) return { eligible: true, confirmedDiscrete: true };
  const assumed = hasDiscreteLayerEvidence(channel, ctx, {
    allowScaledConstant: false,
    assumeDiscreteWithoutEvidence: true,
  });
  return { eligible: assumed, confirmedDiscrete: false };
}

function domainsMatch(left: readonly string[] | null, right: readonly string[] | null): boolean {
  if (left === null && right === null) return true;
  if (left === null || right === null) return false;
  if (left.length !== right.length) return false;
  return left.every((value, index) => value === right[index]);
}

function normalizedThemeKey(guide: Record<string, unknown> | undefined): string {
  const theme = isRecord(guide?.["theme"]) ? guide["theme"] : undefined;
  if (theme === undefined) return "null";
  const obj: Record<string, unknown> = {};
  for (const key of GUIDE_THEME_KEYS) obj[key] = theme[key] ?? null;
  try {
    return JSON.stringify(obj);
  } catch {
    return "unserializable";
  }
}

function resolvedTitle(
  channel: ParallelChannel,
  guide: Record<string, unknown> | undefined,
  labs: Record<string, unknown> | undefined,
  firstField: string,
): string {
  if (typeof guide?.["title"] === "string") return guide["title"];
  if (typeof labs?.[channel] === "string") return labs[channel];
  return humanizeFieldTitle(firstField);
}

function inheritedStringProp(
  prop: "position" | "direction",
  paintGuide: Record<string, unknown> | undefined,
  secondaryGuide: Record<string, unknown> | undefined,
): boolean {
  const paintValue = typeof paintGuide?.[prop] === "string" ? paintGuide[prop] : "auto";
  const secondaryValue =
    typeof secondaryGuide?.[prop] === "string" ? secondaryGuide[prop] : paintValue;
  return secondaryValue !== paintValue;
}

function distinguishesNaFromUnknown(
  channel: ParallelChannel,
  scaleConfig: Record<string, unknown> | undefined,
): boolean {
  if (channel === "color" || channel === "fill") {
    const naRaw =
      typeof scaleConfig?.["naValue"] === "string" ? scaleConfig["naValue"] : DEFAULT_MISSING_COLOR;
    const unknownRaw =
      typeof scaleConfig?.["unknownValue"] === "string"
        ? scaleConfig["unknownValue"]
        : DEFAULT_MISSING_COLOR;
    return normalizeHexColor(naRaw) !== normalizeHexColor(unknownRaw);
  }
  const rawRange = scaleConfig?.["range"];
  const defaults = channel === "shape" ? POINT_SHAPE_NAMES : LINETYPE_NAMES;
  const range: string[] =
    Array.isArray(rawRange) &&
    rawRange.length > 0 &&
    rawRange.every((v): v is string => typeof v === "string")
      ? [...rawRange]
      : [...defaults];
  if (scaleConfig?.["reverse"] === true) range.reverse();
  const fallback = range[0]!;
  const naValue = typeof scaleConfig?.["naValue"] === "string" ? scaleConfig["naValue"] : fallback;
  const unknownValue =
    typeof scaleConfig?.["unknownValue"] === "string" ? scaleConfig["unknownValue"] : fallback;
  return naValue !== unknownValue;
}

interface ParallelChannelState<C extends ParallelChannel> {
  channel: C;
  fields: string[];
  fieldSet: Set<string>;
  scale: Record<string, unknown> | undefined;
  scaleType: string | undefined;
  confirmedDiscrete: boolean;
  domain: string[] | null;
  guide: Record<string, unknown> | undefined;
}

function titleMismatches(
  paint: ParallelChannelState<PaintChannel>,
  secondary: ParallelChannelState<StyleChannel>,
  labs: Record<string, unknown> | undefined,
): boolean {
  const paintTitle = resolvedTitle(paint.channel, paint.guide, labs, paint.fields[0]!);
  const secondaryExplicit =
    typeof secondary.guide?.["title"] === "string" || typeof labs?.[secondary.channel] === "string";
  if (!secondaryExplicit) return false;
  return (
    resolvedTitle(secondary.channel, secondary.guide, labs, secondary.fields[0]!) !== paintTitle
  );
}

function collectMismatches(input: {
  paint: ParallelChannelState<PaintChannel>;
  secondary: ParallelChannelState<StyleChannel>;
  labs: Record<string, unknown> | undefined;
  layers: readonly unknown[];
  plotAes: Aes | undefined;
}): string[] {
  const { paint, secondary, labs, layers, plotAes } = input;
  const mismatches: string[] = [];

  if (!sourcesCompatible(paint.channel, secondary.channel, layers, plotAes)) {
    mismatches.push("source");
  }
  if ((paint.scaleType === "binned") !== (secondary.scaleType === "binned")) {
    mismatches.push("scaleType");
  }
  if (inheritedStringProp("position", paint.guide, secondary.guide)) mismatches.push("position");
  if (inheritedStringProp("direction", paint.guide, secondary.guide)) mismatches.push("direction");
  if (titleMismatches(paint, secondary, labs)) mismatches.push("title");
  if (
    distinguishesNaFromUnknown(paint.channel, paint.scale) !==
    distinguishesNaFromUnknown(secondary.channel, secondary.scale)
  ) {
    mismatches.push("naValue/unknownValue");
  }
  if (normalizedThemeKey(paint.guide) !== normalizedThemeKey(secondary.guide)) {
    mismatches.push("theme");
  }
  for (const [prop, fallback] of GUIDE_SCALAR_PROPS) {
    if ((paint.guide?.[prop] ?? fallback) !== (secondary.guide?.[prop] ?? fallback)) {
      mismatches.push(prop);
    }
  }
  return mismatches;
}

function resolveParallelChannel<C extends ParallelChannel>(input: {
  channel: C;
  ctx: GuideChannelContext;
  guides: Record<string, unknown> | undefined;
  scales: Record<string, unknown> | undefined;
}): ParallelChannelState<C> | null {
  const { channel, ctx, guides, scales } = input;
  const fields = channelMappedFields(channel, ctx.layers, ctx.plotAes);
  if (fields.length === 0) return null;
  const rawScale = scales?.[channel];
  const scale = isRecord(rawScale) ? rawScale : undefined;
  const scaleType = resolveChannelScaleType(channel, scale);
  const discrete = channelDiscreteStatus(channel, scaleType, ctx);
  if (!discrete.eligible) return null;
  const domain = effectiveDomainKeys(channel, scale, scaleType, ctx);
  if (!isDiscreteGuideVisible({ channel, guides, scales, scaleType, effectiveDomain: domain })) {
    return null;
  }
  return {
    channel,
    fields,
    fieldSet: new Set(fields),
    scale,
    scaleType,
    confirmedDiscrete: discrete.confirmedDiscrete,
    domain,
    guide: effectiveNonPositionGuide(channel, guides, scales),
  };
}

function secondaryAdvisoryPath(
  secondary: StyleChannel,
  guides: Record<string, unknown> | undefined,
  scales: Record<string, unknown> | undefined,
  labs: Record<string, unknown> | undefined,
): string {
  if (guides?.[secondary] !== undefined) return `/guides/${secondary}`;
  if (scales?.[secondary] !== undefined) return `/scales/${secondary}`;
  if (labs?.[secondary] !== undefined) return `/labs/${secondary}`;
  return "/guides";
}

function pairSharesMatchingDomain(
  paint: ParallelChannelState<PaintChannel>,
  secondary: ParallelChannelState<StyleChannel>,
): string | null {
  if (secondary.scaleType === "binned" && !paint.confirmedDiscrete) return null;
  const sharedField = secondary.fields.find((field) => paint.fieldSet.has(field));
  if (sharedField === undefined) return null;
  return domainsMatch(paint.domain, secondary.domain) ? sharedField : null;
}

/** Collect `unmerged-parallel-guides` advisories for visible discrete paint + style guide pairs. */
export function collectUnmergedParallelGuideAdvisories(
  spec: Record<string, unknown>,
  layerEvidence: readonly (FieldEvidenceMap | null)[] | null | undefined,
  plotEvidence: FieldEvidenceMap | null,
): SpecAdvisory[] {
  const ctx: GuideChannelContext = {
    layers: Array.isArray(spec["layers"]) ? (spec["layers"] as unknown[]) : [],
    plotAes: isRecord(spec["aes"]) ? spec["aes"] : undefined,
    layerEvidence: layerEvidence ?? undefined,
    plotEvidence,
  };
  const guides = isRecord(spec["guides"]) ? spec["guides"] : undefined;
  const scales = isRecord(spec["scales"]) ? spec["scales"] : undefined;
  const labs = isRecord(spec["labs"]) ? spec["labs"] : undefined;

  // A pair needs one field on both channels. Check the mappings before any column is read.
  const mappedFields = (channels: readonly ParallelChannel[]) =>
    channels.flatMap((channel) => channelMappedFields(channel, ctx.layers, ctx.plotAes));
  const paintFields = new Set(mappedFields(PAINT_CHANNELS));
  if (!mappedFields(STYLE_CHANNELS).some((field) => paintFields.has(field))) return [];

  const paints = PAINT_CHANNELS.map((channel) =>
    resolveParallelChannel({ channel, ctx, guides, scales }),
  ).filter((state): state is ParallelChannelState<PaintChannel> => state !== null);
  if (paints.length === 0) return [];

  const advisories: SpecAdvisory[] = [];
  for (const secondaryChannel of STYLE_CHANNELS) {
    const secondary = resolveParallelChannel({ channel: secondaryChannel, ctx, guides, scales });
    if (secondary === null) continue;

    let firstFailure: {
      paint: PaintChannel;
      sharedField: string;
      mismatches: string[];
    } | null = null;
    let mergedCleanly = false;

    for (const paint of paints) {
      const sharedField = pairSharesMatchingDomain(paint, secondary);
      if (sharedField === null) continue;
      const mismatches = collectMismatches({
        paint,
        secondary,
        labs,
        layers: ctx.layers,
        plotAes: ctx.plotAes,
      });
      if (mismatches.length === 0) {
        mergedCleanly = true;
        break;
      }
      firstFailure ??= { paint: paint.channel, sharedField, mismatches };
    }

    if (mergedCleanly || firstFailure === null) continue;
    const { paint, sharedField, mismatches } = firstFailure;
    const mismatchList = mismatches.join(", ");
    const verb = mismatches.length === 1 ? "differs" : "differ";
    advisories.push({
      code: "unmerged-parallel-guides",
      path: secondaryAdvisoryPath(secondaryChannel, guides, scales, labs),
      message: `${paint} and ${secondaryChannel} both map "${sharedField}" with matching domains, but their legends will not merge because ${mismatchList} ${verb}.`,
      suggestion: {
        description: `Align ${mismatchList} across ${paint} and ${secondaryChannel} (or leave position, direction, and title unset on ${secondaryChannel} so it inherits from ${paint}) instead of suppressing one guide with type: "none".`,
      },
    });
  }

  return advisories;
}
