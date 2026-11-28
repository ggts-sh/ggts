/**
 * Guide-level spec-lint rules: suppressed-mapped-guide, unicode-shape-in-legend-label.
 * Orchestrator: lint.ts.
 */
import type { Aes, ChannelName } from "./schema.js";
import type { SpecAdvisory } from "./lint.js";
import { configuredColorScaleType } from "./scale-color-helpers.js";
import { effectiveChannel, type FieldEvidenceMap, type ProfileFieldType } from "./validate-data.js";
import { hasGeomIntercepts } from "./validate-structure-layer-rule.js";

const NON_POSITION_GUIDE_CHANNELS = [
  "color",
  "fill",
  "size",
  "linewidth",
  "alpha",
  "shape",
  "linetype",
] as const;

const DIRECT_LABEL_GEOMS: ReadonlySet<string> = new Set(["text", "label", "sf_text", "sf_label"]);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function mappedFieldName(
  plotAes: Aes | undefined,
  layerAes: Aes | undefined,
  channel: ChannelName,
): string | null {
  const mapped = effectiveChannel(plotAes, layerAes, channel);
  if (!isRecord(mapped) || !("field" in mapped)) return null;
  return typeof mapped.field === "string" && mapped.field.length > 0 ? mapped.field : null;
}

function guideSuppressionPath(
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

function axisLabelsVisible(
  axis: "x" | "y",
  guides: Record<string, unknown> | undefined,
  scales: Record<string, unknown> | undefined,
  theme: unknown,
): boolean {
  if (guideSuppressionPath(axis, guides, scales) !== null) return false;
  if (isRecord(theme)) {
    const themeKey = axis === "x" ? "labelsX" : "labelsY";
    if (theme[themeKey] === false) return false;
  }
  const top = isRecord(guides?.[axis]) ? guides[axis] : undefined;
  if (top?.["showLabels"] === false) return false;
  const scaleEntry = scales?.[axis];
  const local =
    isRecord(scaleEntry) && isRecord(scaleEntry["guide"]) ? scaleEntry["guide"] : undefined;
  if (top === undefined && local?.["showLabels"] === false) return false;
  return true;
}

function facetFieldName(raw: unknown): string | null {
  if (typeof raw === "string" && raw.length > 0) return raw;
  if (isRecord(raw) && typeof raw["field"] === "string" && raw["field"].length > 0) {
    return raw["field"];
  }
  return null;
}

function visiblyKeyedFields(input: {
  layers: readonly unknown[];
  plotAes: Aes | undefined;
  guides: Record<string, unknown> | undefined;
  scales: Record<string, unknown> | undefined;
  facet: Record<string, unknown> | undefined;
  theme: unknown;
}): Set<string> {
  const { layers, plotAes, guides, scales, facet, theme } = input;
  const fields = new Set<string>();
  const xVisible = axisLabelsVisible("x", guides, scales, theme);
  const yVisible = axisLabelsVisible("y", guides, scales, theme);

  for (const layer of layers) {
    if (!isRecord(layer)) continue;
    const layerAes = isRecord(layer["aes"]) ? (layer["aes"] as Aes) : undefined;
    if (xVisible) {
      const xField = mappedFieldName(plotAes, layerAes, "x");
      if (xField !== null) fields.add(xField);
    }
    if (yVisible) {
      const yField = mappedFieldName(plotAes, layerAes, "y");
      if (yField !== null) fields.add(yField);
    }
    if (typeof layer["geom"] === "string" && DIRECT_LABEL_GEOMS.has(layer["geom"])) {
      const labelField = mappedFieldName(plotAes, layerAes, "label");
      if (labelField !== null) fields.add(labelField);
    }
  }

  if (facet !== undefined) {
    const strip = isRecord(facet["strip"]) ? facet["strip"] : undefined;
    if (strip?.["show"] !== false) {
      for (const key of ["wrap", "rows", "cols"] as const) {
        const field = facetFieldName(facet[key]);
        if (field !== null) fields.add(field);
      }
    }
  }

  return fields;
}

function activePaintChannelFields(
  channel: "color" | "fill",
  layers: readonly unknown[],
  plotAes: Aes | undefined,
  guides: Record<string, unknown> | undefined,
  scales: Record<string, unknown> | undefined,
): Set<string> {
  const fields = new Set<string>();
  if (guideSuppressionPath(channel, guides, scales) !== null) return fields;
  for (const layer of layers) {
    if (!isRecord(layer)) continue;
    const layerAes = isRecord(layer["aes"]) ? (layer["aes"] as Aes) : undefined;
    const field = mappedFieldName(plotAes, layerAes, channel);
    if (field !== null) fields.add(field);
  }
  return fields;
}

function firstUnkeyedFieldForChannel(
  channel: (typeof NON_POSITION_GUIDE_CHANNELS)[number],
  layers: readonly unknown[],
  plotAes: Aes | undefined,
  keyedFields: ReadonlySet<string>,
  twinPaintFields: ReadonlySet<string> | null,
): string | null {
  for (const layer of layers) {
    if (!isRecord(layer)) continue;
    const layerAes = isRecord(layer["aes"]) ? (layer["aes"] as Aes) : undefined;
    const field = mappedFieldName(plotAes, layerAes, channel);
    if (field !== null && !keyedFields.has(field) && twinPaintFields?.has(field) !== true) {
      return field;
    }
  }
  return null;
}

/** Collect `suppressed-mapped-guide` advisories (spec-only: needs "spec"). */
export function collectSuppressedGuideAdvisories(spec: Record<string, unknown>): SpecAdvisory[] {
  const layers = Array.isArray(spec["layers"]) ? (spec["layers"] as unknown[]) : [];
  const plotAes = isRecord(spec["aes"]) ? (spec["aes"] as Aes) : undefined;
  const guides = isRecord(spec["guides"]) ? spec["guides"] : undefined;
  const scales = isRecord(spec["scales"]) ? spec["scales"] : undefined;
  const facet = isRecord(spec["facet"]) ? spec["facet"] : undefined;
  const theme = spec["theme"];
  if (guides === undefined && scales === undefined) return [];

  let keyedFields: Set<string> | null = null;
  const twinCache = new Map<"color" | "fill", Set<string>>();
  const twinFieldsFor = (
    channel: (typeof NON_POSITION_GUIDE_CHANNELS)[number],
  ): Set<string> | null => {
    const twin = channel === "color" ? "fill" : channel === "fill" ? "color" : null;
    if (twin === null) return null;
    let cached = twinCache.get(twin);
    if (cached === undefined) {
      cached = activePaintChannelFields(twin, layers, plotAes, guides, scales);
      twinCache.set(twin, cached);
    }
    return cached;
  };

  const advisories: SpecAdvisory[] = [];
  for (const channel of NON_POSITION_GUIDE_CHANNELS) {
    const suppressionPath = guideSuppressionPath(channel, guides, scales);
    if (suppressionPath === null) continue;
    keyedFields ??= visiblyKeyedFields({ layers, plotAes, guides, scales, facet, theme });
    const field = firstUnkeyedFieldForChannel(
      channel,
      layers,
      plotAes,
      keyedFields,
      twinFieldsFor(channel),
    );
    if (field === null) continue;
    advisories.push({
      code: "suppressed-mapped-guide",
      path: suppressionPath,
      message: `${channel} maps field "${field}", but its guide is suppressed (type: "none"), hiding the scale key from the reader.`,
      suggestion: {
        description: `Restore the ${channel} guide so readers can decode "${field}", remove the ${channel} data mapping if it adds no signal, or label "${field}" directly on the marks.`,
      },
    });
  }

  return advisories;
}

const LEGEND_LABEL_CHANNELS = ["color", "fill", "shape", "linetype"] as const;
type LegendLabelChannel = (typeof LEGEND_LABEL_CHANNELS)[number];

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

/** Unicode geometric shapes and parenthesized line-style tags that duplicate legend keys. */
const LEGEND_KEY_HACK_RE = /[●○■□▲△▼▽◆◇★☆▪▫]|\((?:solid|dashed|dotted|dotdash|longdash|twodash)\)/i;

function effectiveLayerPlotAes(
  layer: Record<string, unknown>,
  plotAes: Aes | undefined,
): Aes | undefined {
  const geom = typeof layer["geom"] === "string" ? layer["geom"] : "";
  const intercepts =
    (geom === "hline" || geom === "vline" || geom === "rule") && hasGeomIntercepts(geom, layer);
  return geom === "abline" || intercepts ? undefined : plotAes;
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

export function isGuideVisible(
  channel: string,
  guides: Record<string, unknown> | undefined,
  scales: Record<string, unknown> | undefined,
  scaleType: string | undefined,
): boolean {
  if (guideSuppressionPath(channel, guides, scales) !== null) return false;
  const guide = effectiveNonPositionGuide(channel, guides, scales);
  if (scaleType === "identity") return guide?.["force"] === true;
  if (scaleType === "manual") {
    const scaleEntry = scales?.[channel];
    const domain =
      isRecord(scaleEntry) && Array.isArray(scaleEntry["domain"])
        ? scaleEntry["domain"]
        : undefined;
    if (domain !== undefined && domain.length < 2 && guide?.["force"] !== true) return false;
  }
  return true;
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

export interface GuideChannelContext {
  layers: readonly unknown[];
  plotAes: Aes | undefined;
  layerEvidence: readonly (FieldEvidenceMap | null)[] | undefined;
  plotEvidence: FieldEvidenceMap | null;
}

export function resolveChannelScaleType(
  channel: LegendLabelChannel,
  scaleConfig: Record<string, unknown> | undefined,
): string | undefined {
  if (scaleConfig === undefined) return undefined;
  if (channel === "color" || channel === "fill") return configuredColorScaleType(scaleConfig);
  return typeof scaleConfig["type"] === "string" ? scaleConfig["type"] : undefined;
}

function fieldInfoForLayer(field: string, layerIndex: number, ctx: GuideChannelContext) {
  return ctx.layerEvidence?.[layerIndex]?.get(field) ?? ctx.plotEvidence?.get(field);
}

export function hasDiscreteLayerEvidence(
  channel: LegendLabelChannel,
  ctx: GuideChannelContext,
  allowScaledConstant: boolean,
): boolean {
  for (let i = 0; i < ctx.layers.length; i++) {
    const layer = ctx.layers[i];
    if (!isRecord(layer)) continue;
    const mapped = effectiveLayerChannel(layer, ctx.plotAes, channel);
    if (!isRecord(mapped)) continue;
    if (allowScaledConstant && "value" in mapped && mapped.scale === true) return true;
    if ("field" in mapped && typeof mapped.field === "string") {
      const info = fieldInfoForLayer(mapped.field, i, ctx);
      if (info === undefined || (info.type !== null && DISCRETE_FIELD_TYPES.has(info.type))) {
        return true;
      }
    }
  }
  return false;
}

function isDiscreteLegendChannel(
  channel: LegendLabelChannel,
  scaleType: string | undefined,
  ctx: GuideChannelContext,
): boolean {
  if (scaleType === "sequential" || scaleType === "binned") return false;
  if (scaleType === "ordinal" || scaleType === "manual" || scaleType === "identity") return true;
  if (channel === "shape" || channel === "linetype") return true;
  return hasDiscreteLayerEvidence(channel, ctx, true);
}

function firstHackString(values: readonly unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && LEGEND_KEY_HACK_RE.test(value)) return value;
  }
  return null;
}

function findScaleLabelsHack(rawLabels: unknown): string | null {
  if (typeof rawLabels === "string") return LEGEND_KEY_HACK_RE.test(rawLabels) ? rawLabels : null;
  if (Array.isArray(rawLabels)) return firstHackString(rawLabels);
  if (isRecord(rawLabels)) return firstHackString(Object.values(rawLabels));
  return null;
}

interface LegendLabelHit {
  path: string;
  sample: string;
  dataField?: string;
}

function findScaleLabelHack(
  channel: LegendLabelChannel,
  scaleConfig: Record<string, unknown> | undefined,
): LegendLabelHit | null {
  if (scaleConfig === undefined) return null;
  const labelSample = findScaleLabelsHack(scaleConfig["labels"]);
  if (labelSample !== null) return { path: `/scales/${channel}/labels`, sample: labelSample };
  if (Array.isArray(scaleConfig["domain"])) {
    const domainSample = firstHackString(scaleConfig["domain"]);
    if (domainSample !== null) return { path: `/scales/${channel}/domain`, sample: domainSample };
  }
  return null;
}

function inspectLayerLegendLabel(
  layer: Record<string, unknown>,
  layerIndex: number,
  channel: LegendLabelChannel,
  ctx: GuideChannelContext,
  seenDataFields: ReadonlySet<string>,
): { mapped: boolean; hit: LegendLabelHit | null } {
  const channelMapping = effectiveLayerChannel(layer, ctx.plotAes, channel);
  if (!isRecord(channelMapping)) return { mapped: false, hit: null };
  if ("field" in channelMapping && typeof channelMapping.field === "string") {
    if (seenDataFields.has(channelMapping.field)) return { mapped: true, hit: null };
    const info = fieldInfoForLayer(channelMapping.field, layerIndex, ctx);
    const sample = info === undefined || info.values === null ? null : firstHackString(info.values);
    const hit =
      sample === null
        ? null
        : { path: `/layers/${layerIndex}/aes/${channel}`, sample, dataField: channelMapping.field };
    return { mapped: true, hit };
  }
  if (
    "value" in channelMapping &&
    channelMapping.scale === true &&
    typeof channelMapping.value === "string"
  ) {
    const hit = LEGEND_KEY_HACK_RE.test(channelMapping.value)
      ? { path: `/layers/${layerIndex}/aes/${channel}`, sample: channelMapping.value }
      : null;
    return { mapped: true, hit };
  }
  return { mapped: false, hit: null };
}

function findChannelLegendLabelHack(
  channel: LegendLabelChannel,
  scaleConfig: Record<string, unknown> | undefined,
  ctx: GuideChannelContext,
  seenDataFields: ReadonlySet<string>,
): LegendLabelHit | null {
  let mapped = false;
  let dataHit: LegendLabelHit | null = null;
  for (let i = 0; i < ctx.layers.length; i++) {
    const layer = ctx.layers[i];
    if (!isRecord(layer)) continue;
    const result = inspectLayerLegendLabel(layer, i, channel, ctx, seenDataFields);
    if (result.mapped) mapped = true;
    dataHit ??= result.hit;
  }
  if (!mapped) return null;
  return findScaleLabelHack(channel, scaleConfig) ?? dataHit;
}

/** Collect `unicode-shape-in-legend-label` advisories for mapped discrete guides. */
export function collectUnicodeLegendLabelAdvisories(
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
  const seenDataFields = new Set<string>();
  const advisories: SpecAdvisory[] = [];

  for (const channel of LEGEND_LABEL_CHANNELS) {
    const rawScale = scales?.[channel];
    const scaleConfig = isRecord(rawScale) ? rawScale : undefined;
    const scaleType = resolveChannelScaleType(channel, scaleConfig);
    if (!isGuideVisible(channel, guides, scales, scaleType)) continue;
    if (!isDiscreteLegendChannel(channel, scaleType, ctx)) continue;

    const hit = findChannelLegendLabelHack(channel, scaleConfig, ctx, seenDataFields);
    if (hit === null) continue;
    if (hit.dataField !== undefined) seenDataFields.add(hit.dataField);

    advisories.push({
      code: "unicode-shape-in-legend-label",
      path: hit.path,
      message: `${channel} discrete legend label ${JSON.stringify(hit.sample)} embeds a Unicode shape symbol or line-style tag, which duplicates the legend key rendered by ggts.`,
      suggestion: {
        description:
          "Use plain category text in labels and map shape or linetype (allowing ggts to merge paint and style guides) instead of embedding glyphs or line-style prose.",
      },
    });
  }

  return advisories;
}
