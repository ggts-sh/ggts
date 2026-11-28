/**
 * Unmerged parallel discrete guide lint rule: `unmerged-parallel-guides`.
 * Mirrors core's post-#2055 guide-merge contract so advisories fire only when
 * two visible discrete guides (color/fill + shape/linetype) truly fail to merge.
 */
import { STYLE_AESTHETIC_GEOMS } from "./capabilities.js";
import { humanizeFieldTitle } from "./humanize-field.js";
import type { SpecAdvisory } from "./lint.js";
import type { Aes } from "./schema.js";
import type { FieldEvidenceMap } from "./validate-data.js";
import {
  effectiveLayerChannel,
  effectiveNonPositionGuide,
  type GuideChannelContext,
  hasDiscreteLayerEvidence,
  isGuideVisible,
  resolveChannelScaleType,
} from "./lint-guide-rules.js";

const PAINT_CHANNELS = ["color", "fill"] as const;
const STYLE_CHANNELS = ["shape", "linetype"] as const;
type PaintChannel = (typeof PAINT_CHANNELS)[number];
type StyleChannel = (typeof STYLE_CHANNELS)[number];
type ParallelChannel = PaintChannel | StyleChannel;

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

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function encodeDomainKey(value: unknown): string {
  if (typeof value === "string") return `s:${value}`;
  if (typeof value === "number") return `n:${Object.is(value, -0) ? "0" : String(value)}`;
  if (typeof value === "boolean") return `b:${String(value)}`;
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  return `o:${JSON.stringify(value) ?? ""}`;
}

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

function channelIsDiscreteCandidate(
  channel: ParallelChannel,
  scaleType: string | undefined,
  ctx: GuideChannelContext,
): boolean {
  if (scaleType === "sequential") return false;
  if (scaleType === "ordinal" || scaleType === "manual" || scaleType === "identity") return true;
  if (scaleType === "binned") return channel === "shape" || channel === "linetype";
  if (channel === "shape" || channel === "linetype") return true;
  return hasDiscreteLayerEvidence(channel, ctx, false);
}

function effectiveDomainKeys(
  channel: ParallelChannel,
  scaleConfig: Record<string, unknown> | undefined,
  scaleType: string | undefined,
  ctx: GuideChannelContext,
): string[] | null {
  if (
    scaleType !== "binned" &&
    Array.isArray(scaleConfig?.["domain"]) &&
    scaleConfig["domain"].length > 0
  ) {
    return scaleConfig["domain"]
      .filter((value) => value !== null)
      .map((value) => encodeDomainKey(value));
  }
  const seen = new Set<string>();
  const keys: string[] = [];
  let sawEvidence = false;
  for (let i = 0; i < ctx.layers.length; i++) {
    const layer = ctx.layers[i];
    if (!isRecord(layer)) continue;
    const mapped = effectiveLayerChannel(layer, ctx.plotAes, channel);
    if (!isRecord(mapped) || !("field" in mapped) || typeof mapped.field !== "string") continue;
    const info = ctx.layerEvidence?.[i]?.get(mapped.field) ?? ctx.plotEvidence?.get(mapped.field);
    if (info === undefined || info.values === null) continue;
    sawEvidence = true;
    for (const value of info.values) {
      if (value === null) continue;
      const encoded = encodeDomainKey(value);
      if (!seen.has(encoded)) {
        seen.add(encoded);
        keys.push(encoded);
      }
    }
  }
  return sawEvidence ? keys : null;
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
  return JSON.stringify(obj);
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

function titleMismatches(
  paint: PaintChannel,
  secondary: StyleChannel,
  paintGuide: Record<string, unknown> | undefined,
  secondaryGuide: Record<string, unknown> | undefined,
  paintFirstField: string,
  secondaryFirstField: string,
  labs: Record<string, unknown> | undefined,
): boolean {
  const paintTitle = resolvedTitle(paint, paintGuide, labs, paintFirstField);
  const secondaryExplicit =
    typeof secondaryGuide?.["title"] === "string" || typeof labs?.[secondary] === "string";
  if (!secondaryExplicit) return false;
  return resolvedTitle(secondary, secondaryGuide, labs, secondaryFirstField) !== paintTitle;
}

function labelsMismatch(
  paintScale: Record<string, unknown> | undefined,
  secondaryScale: Record<string, unknown> | undefined,
): boolean {
  const paintLabels = paintScale?.["labels"];
  const secondaryLabels = secondaryScale?.["labels"];
  if (paintLabels === undefined && secondaryLabels === undefined) return false;
  return JSON.stringify(paintLabels) !== JSON.stringify(secondaryLabels);
}

interface ParallelChannelState<C extends ParallelChannel> {
  channel: C;
  fields: string[];
  fieldSet: Set<string>;
  scale: Record<string, unknown> | undefined;
  scaleType: string | undefined;
  domain: string[] | null;
  guide: Record<string, unknown> | undefined;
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
  if (
    titleMismatches(
      paint.channel,
      secondary.channel,
      paint.guide,
      secondary.guide,
      paint.fields[0]!,
      secondary.fields[0]!,
      labs,
    )
  ) {
    mismatches.push("title");
  }
  if (labelsMismatch(paint.scale, secondary.scale)) mismatches.push("labels");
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
  mustOverlap?: ReadonlySet<string>;
}): ParallelChannelState<C> | null {
  const { channel, ctx, guides, scales, mustOverlap } = input;
  const fields = channelMappedFields(channel, ctx.layers, ctx.plotAes);
  if (fields.length === 0) return null;
  if (mustOverlap !== undefined && !fields.some((field) => mustOverlap.has(field))) return null;
  const rawScale = scales?.[channel];
  const scale = isRecord(rawScale) ? rawScale : undefined;
  const scaleType = resolveChannelScaleType(channel, scale);
  if (!isGuideVisible(channel, guides, scales, scaleType)) return null;
  if (!channelIsDiscreteCandidate(channel, scaleType, ctx)) return null;
  const domain = effectiveDomainKeys(channel, scale, scaleType, ctx);
  return {
    channel,
    fields,
    fieldSet: new Set(fields),
    scale,
    scaleType,
    domain,
    guide: effectiveNonPositionGuide(channel, guides, scales),
  };
}

function secondaryAdvisoryPath(
  secondary: StyleChannel,
  guides: Record<string, unknown> | undefined,
  scales: Record<string, unknown> | undefined,
): string {
  if (guides?.[secondary] !== undefined) return `/guides/${secondary}`;
  if (scales?.[secondary] !== undefined) return `/scales/${secondary}`;
  return "/guides";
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
  const advisories: SpecAdvisory[] = [];

  for (const paintChannel of PAINT_CHANNELS) {
    const paint = resolveParallelChannel({ channel: paintChannel, ctx, guides, scales });
    if (paint === null) continue;

    for (const secondaryChannel of STYLE_CHANNELS) {
      const secondary = resolveParallelChannel({
        channel: secondaryChannel,
        ctx,
        guides,
        scales,
        mustOverlap: paint.fieldSet,
      });
      if (secondary === null || !domainsMatch(paint.domain, secondary.domain)) continue;
      const mismatches = collectMismatches({
        paint,
        secondary,
        labs,
        layers: ctx.layers,
        plotAes: ctx.plotAes,
      });
      if (mismatches.length === 0) continue;

      const sharedField = secondary.fields.find((field) => paint.fieldSet.has(field))!;
      const mismatchList = mismatches.join(", ");
      advisories.push({
        code: "unmerged-parallel-guides",
        path: secondaryAdvisoryPath(secondaryChannel, guides, scales),
        message: `${paintChannel} and ${secondaryChannel} both map "${sharedField}" with matching domains, but their legends will not merge because ${mismatchList} differs.`,
        suggestion: {
          description: `Align ${mismatchList} across ${paintChannel} and ${secondaryChannel} (or leave position, direction, and title unset on ${secondaryChannel} so it inherits from ${paintChannel}) instead of suppressing one guide with type: "none".`,
        },
      });
    }
  }

  return advisories;
}
