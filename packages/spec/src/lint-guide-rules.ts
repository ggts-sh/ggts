/**
 * Guide-level spec-lint rules: suppressed-mapped-guide, unicode-shape-in-legend-label.
 * Orchestrator: lint.ts. Shared helpers: lint-guide-shared.ts.
 */
import type { Aes, ChannelName } from "./schema.js";
import type { SpecAdvisory } from "./lint.js";
import { effectiveChannel, type FieldEvidenceMap } from "./validate-data.js";
import { isRecord } from "./validate-structure-layer-shared.js";
import {
  effectiveDomainKeys,
  effectiveLayerChannel,
  fieldInfoForLayer,
  type GuideChannelContext,
  guideSuppressionPath,
  hasDiscreteLayerEvidence,
  isDiscreteGuideVisible,
  isValidIdentityValue,
  LEGEND_LABEL_CHANNELS,
  type LegendLabelChannel,
  resolveChannelScaleType,
} from "./lint-guide-shared.js";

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

function mappedFieldName(
  plotAes: Aes | undefined,
  layerAes: Aes | undefined,
  channel: ChannelName,
): string | null {
  const mapped = effectiveChannel(plotAes, layerAes, channel);
  if (!isRecord(mapped) || !("field" in mapped)) return null;
  return typeof mapped.field === "string" && mapped.field.length > 0 ? mapped.field : null;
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

/** Unicode geometric shapes and parenthesized line-style tags that duplicate legend keys. */
const LEGEND_KEY_HACK_RE = /[●○■□▲△▼▽◆◇★☆▪▫]|\((?:solid|dashed|dotted|dotdash|longdash|twodash)\)/i;

function isDiscreteLegendChannel(
  channel: LegendLabelChannel,
  scaleType: string | undefined,
  ctx: GuideChannelContext,
): boolean {
  if (scaleType === "sequential" || scaleType === "binned") return false;
  if (scaleType === "ordinal" || scaleType === "manual" || scaleType === "identity") return true;
  if (channel === "shape" || channel === "linetype") return true;
  return hasDiscreteLayerEvidence(channel, ctx, {
    allowScaledConstant: true,
    assumeDiscreteWithoutEvidence: true,
  });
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

function channelHasAnyMapping(channel: LegendLabelChannel, ctx: GuideChannelContext): boolean {
  for (const layer of ctx.layers) {
    if (!isRecord(layer)) continue;
    const mapped = effectiveLayerChannel(layer, ctx.plotAes, channel);
    if (!isRecord(mapped)) continue;
    if ("field" in mapped && typeof mapped.field === "string") return true;
    if ("value" in mapped && mapped.scale === true) return true;
  }
  return false;
}

function inspectExplicitScaleLabelsOrDomain(
  channel: LegendLabelChannel,
  scaleConfig: Record<string, unknown> | undefined,
): { handled: boolean; hit: LegendLabelHit | null } {
  if (scaleConfig === undefined) return { handled: false, hit: null };
  if (scaleConfig["labels"] !== undefined) {
    const labelSample = findScaleLabelsHack(scaleConfig["labels"]);
    return {
      handled: true,
      hit: labelSample === null ? null : { path: `/scales/${channel}/labels`, sample: labelSample },
    };
  }
  if (Array.isArray(scaleConfig["domain"]) && scaleConfig["domain"].length > 0) {
    const domainSample = firstHackString(scaleConfig["domain"]);
    return {
      handled: true,
      hit:
        domainSample === null ? null : { path: `/scales/${channel}/domain`, sample: domainSample },
    };
  }
  return { handled: false, hit: null };
}

function findDataLegendLabelHack(input: {
  channel: LegendLabelChannel;
  scaleType: string | undefined;
  ctx: GuideChannelContext;
  seenDataFields: ReadonlySet<string>;
}): LegendLabelHit | null {
  const { channel, scaleType, ctx, seenDataFields } = input;
  const seenColumns = new Set<readonly unknown[]>();
  const isRenderable = (value: unknown): boolean =>
    scaleType !== "identity" || isValidIdentityValue(channel, value);

  for (let i = 0; i < ctx.layers.length; i++) {
    const layer = ctx.layers[i];
    if (!isRecord(layer)) continue;
    const mapped = effectiveLayerChannel(layer, ctx.plotAes, channel);
    if (!isRecord(mapped)) continue;
    if ("field" in mapped && typeof mapped.field === "string") {
      if (seenDataFields.has(mapped.field)) continue;
      const info = fieldInfoForLayer(mapped.field, i, ctx);
      if (info === undefined || info.values === null || seenColumns.has(info.values)) continue;
      seenColumns.add(info.values);
      const sample = firstHackString(
        scaleType === "identity" ? info.values.filter(isRenderable) : info.values,
      );
      if (sample !== null) {
        return { path: `/layers/${i}/aes/${channel}`, sample, dataField: mapped.field };
      }
      continue;
    }
    if (
      "value" in mapped &&
      mapped.scale === true &&
      typeof mapped.value === "string" &&
      isRenderable(mapped.value) &&
      LEGEND_KEY_HACK_RE.test(mapped.value)
    ) {
      return { path: `/layers/${i}/aes/${channel}`, sample: mapped.value };
    }
  }
  return null;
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
    if (!channelHasAnyMapping(channel, ctx)) continue;
    const rawScale = scales?.[channel];
    const scaleConfig = isRecord(rawScale) ? rawScale : undefined;
    const scaleType = resolveChannelScaleType(channel, scaleConfig);
    if (!isDiscreteLegendChannel(channel, scaleType, ctx)) continue;
    const effectiveDomain =
      scaleType === "manual" || scaleType === "identity"
        ? effectiveDomainKeys(channel, scaleConfig, scaleType, ctx)
        : null;
    if (!isDiscreteGuideVisible({ channel, guides, scales, scaleType, effectiveDomain })) continue;

    const explicit = inspectExplicitScaleLabelsOrDomain(channel, scaleConfig);
    const hit = explicit.handled
      ? explicit.hit
      : findDataLegendLabelHack({ channel, scaleType, ctx, seenDataFields });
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
