/**
 * Stepped (binned) legend bin lookup and single-row step resolution.
 *
 * Shared between `legend-entry-key-index.ts`, `legend-mark-preview.ts`,
 * and `legend-filter-entries.ts` without barrel imports. Imports the
 * type-only-dependency `scale-color-binned-core.ts` helper for sorted bin lookup.
 */
import { isInteractiveLegendScale, type LegendEntryIdentity } from "./legend-focus.js";
import { findSortedBinIndex, type BinBounds } from "./pipeline/scale-color-binned-core.js";
import type { BinnedColorScale } from "./scales/non-position-color.js";
import { isInteractiveStepsLegendEntry } from "./scene-legend-steps.js";
import type { SceneInteractiveStepsLegendEntry, SceneLegend, SceneStepsLegend } from "./scene.js";
import { cellToNumber, type CellValue } from "./table.js";

export type LegendMappedField = {
  readonly channel: string;
  readonly field: string;
  readonly source?: "stat";
};

export type ChannelMapping = {
  readonly field: string;
  readonly source: "row" | "stat";
};

type LegendScaleSlot = { readonly kind: string; readonly scale: unknown } | null;
export type LegendScaleSlots = Readonly<{
  readonly color?: LegendScaleSlot;
  readonly fill?: LegendScaleSlot;
}>;

/** Minimal plot surface needed to resolve a single row's stepped legend entry. */
export type LegendStepPlotModel = {
  readonly scene: { readonly legends: readonly SceneLegend[] };
  readonly layerFields: ReadonlyArray<ReadonlyArray<LegendMappedField> | undefined>;
  readonly layerScaledConstants: ReadonlyArray<Readonly<Record<string, unknown>> | undefined>;
  readonly scales?: LegendScaleSlots;
};

/**
 * The step of a source row with a mark in a layer.
 * Returns `null` when only the full entry-key index can determine membership.
 */
export type LegendStepOfRow = (
  layerIndex: number,
  row: Record<string, CellValue>,
) => LegendEntryIdentity | undefined | null;

type StepLookupEntry = BinBounds & { readonly entryIndex: number };
type StepScaleLookup = {
  readonly scale: BinnedColorScale;
  readonly entryByBin: ReadonlyArray<number | undefined>;
};

export type StepLegendLookupTarget = {
  readonly scale: LegendEntryIdentity["scale"];
  readonly aesthetics: readonly string[];
  readonly lookup: readonly StepLookupEntry[];
  readonly entryIndexFor: (value: unknown) => number | undefined;
};

/** Resolve the runtime binned scale for `color` or `fill` when present. */
export function binnedScaleForSlot(
  scales: LegendScaleSlots | undefined,
  scale: string,
): BinnedColorScale | undefined {
  const slot = scale === "color" || scale === "fill" ? scales?.[scale] : undefined;
  return slot?.kind === "binned" ? (slot.scale as BinnedColorScale) : undefined;
}

/** Resolve each channel's mapped field (first non-stat wins; stat fallback otherwise). */
export function indexLayerFieldsByChannel(
  fields: readonly LegendMappedField[] | undefined,
): ReadonlyMap<string, ChannelMapping> {
  const byChannel = new Map<string, ChannelMapping>();
  if (fields === undefined) return byChannel;
  for (const mapped of fields) {
    const existing = byChannel.get(mapped.channel);
    if (mapped.source === "stat") {
      if (existing === undefined)
        byChannel.set(mapped.channel, { field: mapped.field, source: "stat" });
    } else if (existing === undefined || existing.source === "stat") {
      byChannel.set(mapped.channel, { field: mapped.field, source: "row" });
    }
  }
  return byChannel;
}

/** Build sorted interactive step entries retaining their original display index. */
function buildStepLookup(
  entries: readonly SceneStepsLegend["entries"][number][],
): StepLookupEntry[] {
  return entries
    .flatMap((entry, entryIndex) =>
      isInteractiveStepsLegendEntry(entry) ? [{ ...entry, entryIndex }] : [],
    )
    .toSorted((left, right) => left.lower - right.lower);
}

/** Map scale-order bin indexes to display-order legend entry indexes. */
function buildStepScaleLookup(
  scale: BinnedColorScale,
  lookup: readonly StepLookupEntry[],
): StepScaleLookup | undefined {
  const binCount = scale.breaks.length - 1;
  if (binCount <= 0) return undefined;
  const binByLower = new Map<number, number>();
  for (let i = 0; i < binCount; i++) binByLower.set(scale.breaks[i]!, i);
  const entryByBin: (number | undefined)[] = Array.from({ length: binCount });
  let matched = 0;
  for (const entry of lookup) {
    const binIndex = binByLower.get(entry.lower);
    if (binIndex === undefined || scale.breaks[binIndex + 1] !== entry.upper) continue;
    if (entryByBin[binIndex] !== undefined) continue;
    entryByBin[binIndex] = entry.entryIndex;
    matched++;
  }
  return matched === 0 ? undefined : { scale, entryByBin };
}

/** Resolve the display-order entry index containing `value`. */
function stepEntryIndex(
  lookup: readonly StepLookupEntry[],
  value: unknown,
  scaleLookup: StepScaleLookup | undefined,
): number | undefined {
  if (scaleLookup !== undefined) {
    const binIndex = scaleLookup.scale.binIndexOf(value);
    return binIndex === undefined ? undefined : scaleLookup.entryByBin[binIndex];
  }
  const index = findSortedBinIndex(lookup, cellToNumber(value));
  return index === undefined ? undefined : lookup[index]!.entryIndex;
}

/** Build lookup target metadata for one interactive stepped scene legend. */
export function buildStepLegendTarget(
  sceneLegend: SceneLegend,
  binnedScale: (scale: string) => BinnedColorScale | undefined,
): StepLegendLookupTarget | undefined {
  if (sceneLegend.type !== "steps" || !isInteractiveLegendScale(sceneLegend.scale))
    return undefined;
  const lookup = buildStepLookup(sceneLegend.entries);
  if (lookup.length === 0) return undefined;
  const binned = binnedScale(sceneLegend.scale);
  const scaleLookup = binned === undefined ? undefined : buildStepScaleLookup(binned, lookup);
  return {
    scale: sceneLegend.scale,
    aesthetics: sceneLegend.aesthetics ?? [sceneLegend.scale],
    lookup,
    entryIndexFor: (value) => stepEntryIndex(lookup, value, scaleLookup),
  };
}

/** True when `value` falls inside one interactive stepped legend entry. */
export function isValueInStepEntry(
  entry: SceneInteractiveStepsLegendEntry,
  value: unknown,
  binnedScale: BinnedColorScale | undefined,
): boolean {
  if (binnedScale !== undefined) {
    const binIndex = binnedScale.binIndexOf(value);
    return (
      binIndex !== undefined &&
      binnedScale.breaks[binIndex] === entry.lower &&
      binnedScale.breaks[binIndex + 1] === entry.upper
    );
  }
  const numeric = cellToNumber(value);
  return (
    Number.isFinite(numeric) &&
    numeric >= entry.lower &&
    (numeric < entry.upper || (numeric === entry.upper && entry.upperInclusive))
  );
}

/**
 * Determine a single row's stepped legend entry per layer when possible.
 * Returns `null` when callers must fall back to the full entry-key index.
 */
export function legendStepOfRow(model: LegendStepPlotModel): LegendStepOfRow {
  const stepLegends = model.scene.legends.flatMap(
    (sceneLegend) =>
      buildStepLegendTarget(sceneLegend, (scale) => binnedScaleForSlot(model.scales, scale)) ?? [],
  );
  const [legend] = stepLegends;
  if (legend === undefined || stepLegends.length > 1) return () => null;
  const ownByLayer: (string | undefined)[] = [];
  const fields = new Set<string>();
  for (let layer = 0; layer < model.layerFields.length; layer++) {
    const byChannel = indexLayerFieldsByChannel(model.layerFields[layer]);
    const layerSeen = new Set<string>();
    let firstField: string | undefined;
    for (const aesthetic of legend.aesthetics) {
      const mapping = byChannel.get(aesthetic);
      const scaledConstant =
        mapping === undefined ? model.layerScaledConstants[layer]?.[aesthetic] : undefined;
      if (mapping === undefined && scaledConstant === undefined) continue;
      if (mapping === undefined || mapping.source === "stat") return () => null;
      if (layerSeen.has(mapping.field)) continue;
      layerSeen.add(mapping.field);
      fields.add(mapping.field);
      firstField ??= mapping.field;
    }
    ownByLayer.push(firstField);
  }
  return (layerIndex, row) => {
    const own = ownByLayer[layerIndex];
    if (own === undefined) return null;
    const entryIndex = legend.entryIndexFor(row[own]);
    for (const field of fields) {
      const other = legend.entryIndexFor(row[field]);
      if (other !== undefined && other !== entryIndex) return null;
    }
    return entryIndex === undefined ? undefined : { scale: legend.scale, entryIndex };
  };
}
