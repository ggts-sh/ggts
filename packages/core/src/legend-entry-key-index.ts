/**
 * Pure legend entry → semantic-key index builders.
 *
 * Reactive service: `entry-key-index.svelte.ts`. Identity/roving helpers: `focus.ts`.
 */
import type { CellValue, SceneLegend, SceneLegendEntry } from "./index.js";
import { cellToNumber, encodeKey } from "./index.js";
import type { SceneStepsLegend } from "./scene.js";
import type { BinnedColorScale } from "./scales/non-position-color.js";
import { isInteractiveStepsLegendEntry } from "./scene-legend-steps.js";

import { iterateCandidates, type CandidateLookup } from "./host-selection.js";
import {
  isInteractiveLegendScale,
  legendIdentityKey,
  type LegendEntryIdentity,
} from "./legend-focus.js";
import { findSortedBinIndex, type BinBounds } from "./pipeline/scale-color-binned-core.js";

/**
 * Stable Map key for discrete legend values: `encodeKey` plus `-0` ≡ `0`
 * (raw encodeKey distinguishes signed zero; Date by getTime, NaN ≡ NaN).
 */
function legendValueToken(value: unknown): string {
  if (typeof value === "number" && Object.is(value, -0)) return encodeKey(0);
  return encodeKey(value);
}

/** First-match entryIndex map for one discrete legend (findIndex semantics). */
function buildEntryIndexByToken(entries: readonly SceneLegendEntry[]): ReadonlyMap<string, number> {
  const byToken = new Map<string, number>();
  for (let entryIndex = 0; entryIndex < entries.length; entryIndex++) {
    const token = legendValueToken(entries[entryIndex]!.value);
    if (!byToken.has(token)) byToken.set(token, entryIndex);
  }
  return byToken;
}

type LegendMappedField = {
  readonly channel: string;
  readonly field: string;
  readonly source?: "stat";
};

type ChannelMapping = {
  readonly field: string;
  readonly source: "row" | "stat";
};

type LegendKeyCandidate = {
  readonly layerIndex: number;
  readonly lineage: number;
  readonly rowIndex: number | null;
  readonly colorValue?: CellValue;
  readonly fillValue?: CellValue;
  readonly sizeValue?: CellValue;
  readonly linewidthValue?: CellValue;
  readonly alphaValue?: CellValue;
  readonly shapeValue?: CellValue;
  readonly linetypeValue?: CellValue;
};

type LegendScaleSlot = {
  readonly kind: string;
  readonly scale: unknown;
} | null;

/**
 * Narrow adapter for buildLegendEntryKeyIndex.
 * Hosts map RenderModel + semantic keys into this surface.
 */
export type LegendKeyIndexAdapter = {
  readonly legends: readonly SceneLegend[];
  /** Candidates in id-ascending order (null candidates already filtered). */
  candidates(): Iterable<LegendKeyCandidate>;
  layerFields(layerIndex: number): readonly LegendMappedField[] | undefined;
  /**
   * Scaled constant for a layer channel (`aes: { color: { value, scale: true } }`).
   * When present and no field mapping exists, every row of the layer matches
   * the legend entry equal to this value.
   */
  layerScaledConstant?(layerIndex: number, channel: string): unknown;
  /** Runtime binned color/fill scale for stepped legends when available. */
  binnedScale?(scale: string): BinnedColorScale | undefined;
  lineageKeys(lineageId: number): Iterable<number>;
  row(rowIndex: number, field?: string): Record<string, CellValue> | null;
  /** Semantic key for a source row; null/undefined rows are skipped. */
  semanticKey(rowIndex: number): PropertyKey | null | undefined;
};

/**
 * Build the discrete legend entry → semantic key index.
 *
 * Contract (characterizes GGPlot host behavior):
 * - Pre-seed empty buckets for every discrete entry (unmatched stay []).
 * - Skip ramp legends and null candidates.
 * - Map the first non-stat field whose channel equals the legend scale; when
 *   only a stat mapping exists, resolve the candidate's stat value once and
 *   assign it to every semantic key in that candidate's lineage without
 *   reading the stat field from source rows.
 * - Stepped legends use the runtime binned scale when available and map
 *   scale-order bin indexes to display-order scene entries.
 * - When no field mapping exists, fall back to layerScaledConstant for that
 *   channel (scaled constant aes) and match the constant against entries.
 * - Row membership = lineage row indexes (insertion order) then candidate
 *   rowIndex if not already present.
 * - Each layer reads a lineage once and a source row once for all its legends,
 *   because the row alone decides its entry. A legend of two fields, which a
 *   chart never makes, adds a second read and keeps the order of its aesthetics.
 *   A stat value belongs to the candidate, so there each legend entry reads
 *   them once.
 * - Skip null rows (field path) / null keys; constant path only needs keys.
 * - Match entry values via pre-built token→index maps (NaN, Date, -0/0);
 *   O(E) prep + O(1) per row, not findIndex.
 * - Layer field maps built once per layer (first non-stat channel → field,
 *   otherwise first stat mapping).
 * - Final keys are first-seen unique order. `keysForLegendEntry` freezes the list that it gives.
 */
/** Row field value or scaled constant; `skip` when the row is missing. */
function resolveLegendMatchValue(
  adapter: LegendKeyIndexAdapter,
  field: string | undefined,
  scaledConstant: unknown,
  rowIndex: number,
): { readonly skip: true } | { readonly skip: false; readonly value: unknown } {
  if (field === undefined) return { skip: false, value: scaledConstant };
  const row = adapter.row(rowIndex, field);
  if (row === null) return { skip: true };
  return { skip: false, value: row[field] };
}

/**
 * GGPlot host surface for legend entry key indexing (null model → empty map).
 * Candidate walk is id-ascending via `iterateCandidates` (first-seen key order).
 */
export type LegendKeyIndexPlotModel = {
  readonly scene: { readonly legends: readonly SceneLegend[] };
  readonly candidates: CandidateLookup<LegendKeyCandidate>;
  readonly layerFields: ReadonlyArray<
    | ReadonlyArray<{
        readonly channel: string;
        readonly field: string;
        readonly source?: "stat";
      }>
    | undefined
  >;
  readonly layerScaledConstants: ReadonlyArray<Readonly<Record<string, unknown>> | undefined>;
  readonly scales?: Readonly<{
    readonly color?: LegendScaleSlot;
    readonly fill?: LegendScaleSlot;
  }>;
  readonly lineage: { keys(lineageId: number): Iterable<number> };
  row(rowIndex: number, field?: string): Record<string, CellValue> | null;
};

/**
 * Build the legend entry → semantic keys index for a plot model.
 * Host keeps `semanticKey` as a callback so `$derived` tracks key map updates.
 */
export function buildLegendEntryKeyIndexForPlot(input: {
  readonly model: LegendKeyIndexPlotModel | null;
  readonly semanticKey: (rowIndex: number) => PropertyKey | null | undefined;
}): ReadonlyMap<string, readonly PropertyKey[]> {
  if (input.model === null) return new Map();
  return buildLegendEntryKeyIndex(plotAdapter(input.model, input.semanticKey));
}

function plotAdapter(
  model: LegendKeyIndexPlotModel,
  semanticKey: LegendKeyIndexAdapter["semanticKey"],
): LegendKeyIndexAdapter {
  return {
    legends: model.scene.legends,
    candidates: function* () {
      for (const candidate of iterateCandidates(model.candidates)) yield candidate;
    },
    layerFields: (layerIndex) => model.layerFields[layerIndex],
    layerScaledConstant: (layerIndex, channel) => model.layerScaledConstants[layerIndex]?.[channel],
    binnedScale: (scale) => {
      const slot = scale === "color" || scale === "fill" ? model.scales?.[scale] : undefined;
      return slot?.kind === "binned" ? (slot.scale as BinnedColorScale) : undefined;
    },
    lineageKeys: (lineageId) => model.lineage.keys(lineageId),
    row: (rowIndex, name) => model.row(rowIndex, name),
    semanticKey,
  };
}

/** The step of a source row with a mark in a layer. Null: only the index of all rows can tell. */
export type LegendStepOfRow = (
  layerIndex: number,
  row: Record<string, CellValue>,
) => LegendEntryIdentity | undefined | null;

/**
 * The mapped fields of a row decide its step in each layer. If they give different steps,
 * or if a layer uses a constant or a statistic, the row can have marks in several steps.
 */
export function legendStepOfRow(model: LegendKeyIndexPlotModel): LegendStepOfRow {
  const adapter = plotAdapter(model, () => null);
  const legends = adapter.legends.flatMap((legend) =>
    legend.type === "steps" ? (legendKeyTargets(adapter, legend) ?? []) : [],
  );
  const slots = Array.from(model.layerFields, (_, layer) =>
    legendLayerSlots(adapter, legends, layer),
  );
  const [legend] = legends;
  const fields = new Set<string>();
  for (const { field, stat } of slots.flat()) {
    if (stat || field === undefined) return () => null;
    fields.add(field);
  }
  return (layerIndex, row) => {
    const own = slots[layerIndex]?.[0]?.field;
    if (legend === undefined || legends.length > 1 || own === undefined) return null;
    const entryIndex = legend.entryIndexFor(row[own]);
    for (const field of fields) {
      const other = legend.entryIndexFor(row[field]);
      if (other !== undefined && other !== entryIndex) return null;
    }
    return entryIndex === undefined ? undefined : { scale: legend.scale, entryIndex };
  };
}

/**
 * Resolve each channel's mapped field. First non-stat field wins; stat
 * mappings are retained only when no non-stat field exists for that channel.
 * Built once per layer so candidate×legend walks are O(1) lookups.
 */
function indexLayerFieldsByChannel(
  fields: readonly LegendMappedField[] | undefined,
): ReadonlyMap<string, ChannelMapping> {
  const byChannel = new Map<string, ChannelMapping>();
  if (fields === undefined) return byChannel;
  for (const mapped of fields) {
    const existing = byChannel.get(mapped.channel);
    if (mapped.source === "stat") {
      if (existing === undefined)
        byChannel.set(mapped.channel, { field: mapped.field, source: "stat" });
      continue;
    }
    if (existing === undefined || existing.source === "stat")
      byChannel.set(mapped.channel, { field: mapped.field, source: "row" });
  }
  return byChannel;
}

type StepLookupEntry = BinBounds & {
  readonly entryIndex: number;
};
type StepScaleLookup = {
  readonly scale: BinnedColorScale;
  readonly entryByBin: ReadonlyArray<number | undefined>;
};

function buildStepLookup(
  entries: readonly SceneStepsLegend["entries"][number][],
): StepLookupEntry[] {
  return entries
    .flatMap((entry, entryIndex) =>
      isInteractiveStepsLegendEntry(entry) ? [{ ...entry, entryIndex }] : [],
    )
    .toSorted((left, right) => left.lower - right.lower);
}

function buildStepScaleLookup(
  scale: BinnedColorScale,
  lookup: readonly StepLookupEntry[],
): StepScaleLookup | undefined {
  const binCount = scale.breaks.length - 1;
  if (binCount <= 0) return undefined;
  const binByLower = new Map<number, number>();
  for (let binIndex = 0; binIndex < binCount; binIndex++)
    binByLower.set(scale.breaks[binIndex]!, binIndex);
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

function stepEntryIndex(
  lookup: readonly StepLookupEntry[],
  value: unknown,
  scaleLookup: StepScaleLookup | undefined,
): number | undefined {
  if (scaleLookup !== undefined) {
    const binIndex = scaleLookup.scale.binIndexOf(value);
    return binIndex === undefined ? undefined : scaleLookup.entryByBin[binIndex];
  }
  const numeric = cellToNumber(value as CellValue);
  const index = findSortedBinIndex(lookup, numeric);
  return index === undefined ? undefined : lookup[index]!.entryIndex;
}

const MISSING_CANDIDATE_VALUE = Symbol("missing-candidate-value");

function candidateChannelValue(candidate: LegendKeyCandidate, channel: string): unknown {
  switch (channel) {
    case "color": {
      const value = candidate.colorValue;
      return value === undefined ? MISSING_CANDIDATE_VALUE : value;
    }
    case "fill": {
      const value = candidate.fillValue;
      return value === undefined ? MISSING_CANDIDATE_VALUE : value;
    }
    case "size": {
      const value = candidate.sizeValue;
      return value === undefined ? MISSING_CANDIDATE_VALUE : value;
    }
    case "linewidth": {
      const value = candidate.linewidthValue;
      return value === undefined ? MISSING_CANDIDATE_VALUE : value;
    }
    case "alpha": {
      const value = candidate.alphaValue;
      return value === undefined ? MISSING_CANDIDATE_VALUE : value;
    }
    case "shape": {
      const value = candidate.shapeValue;
      return value === undefined ? MISSING_CANDIDATE_VALUE : value;
    }
    case "linetype": {
      const value = candidate.linetypeValue;
      return value === undefined ? MISSING_CANDIDATE_VALUE : value;
    }
    default:
      return MISSING_CANDIDATE_VALUE;
  }
}

/** Rows and lineages that a pass, or a legend entry of a stat value, has already read. */
type VisitedRows = { readonly lineages: Set<number>; readonly rows: Set<number> };
type LegendTarget = VisitedRows & { readonly keys: PropertyKey[] };

/** One discrete or stepped legend with its entry lookup and the keys of each entry. */
type LegendKeyTargets = {
  readonly aesthetics: readonly string[];
  readonly entryIndexFor: (value: unknown) => number | undefined;
  readonly targets: ReadonlyMap<number, LegendTarget>;
};

/** How one layer feeds one legend: a source field, a scaled constant, or a stat value. */
type LegendLayerSlot = {
  readonly legend: LegendKeyTargets;
  readonly aesthetic: string;
  readonly field: string | undefined;
  readonly scaledConstant: unknown;
  readonly stat: boolean;
};

/** One walk over the rows of a layer, with at most one slot of each legend. */
type LegendLayerPass = VisitedRows & {
  readonly statSlots: LegendLayerSlot[];
  readonly rowSlots: LegendLayerSlot[];
};

function visitedRows(): VisitedRows {
  return { lineages: new Set(), rows: new Set() };
}

function legendKeyTargets(
  adapter: LegendKeyIndexAdapter,
  sceneLegend: SceneLegend,
): (LegendKeyTargets & { readonly scale: LegendEntryIdentity["scale"] }) | undefined {
  if (sceneLegend.type === "discrete") {
    if (sceneLegend.interactive === false) return undefined;
    const lookup = buildEntryIndexByToken(sceneLegend.entries);
    return {
      scale: sceneLegend.scale,
      aesthetics: sceneLegend.aesthetics ?? [sceneLegend.scale],
      entryIndexFor: (value) => lookup.get(legendValueToken(value)),
      targets: new Map(
        sceneLegend.entries.map((_, entryIndex) => [entryIndex, { ...visitedRows(), keys: [] }]),
      ),
    };
  }
  if (sceneLegend.type !== "steps" || !isInteractiveLegendScale(sceneLegend.scale))
    return undefined;
  const lookup = buildStepLookup(sceneLegend.entries);
  if (lookup.length === 0) return undefined;
  const binnedScale = adapter.binnedScale?.(sceneLegend.scale);
  const scaleLookup =
    binnedScale === undefined ? undefined : buildStepScaleLookup(binnedScale, lookup);
  return {
    scale: sceneLegend.scale,
    aesthetics: sceneLegend.aesthetics ?? [sceneLegend.scale],
    entryIndexFor: (value) => stepEntryIndex(lookup, value, scaleLookup),
    targets: new Map(lookup.map(({ entryIndex }) => [entryIndex, { ...visitedRows(), keys: [] }])),
  };
}

/** Resolved once per layer, so a candidate needs no lookup by name. */
function legendLayerSlots(
  adapter: LegendKeyIndexAdapter,
  legends: readonly LegendKeyTargets[],
  layerIndex: number,
): LegendLayerSlot[] {
  const byChannel = indexLayerFieldsByChannel(adapter.layerFields(layerIndex));
  return legends.flatMap((legend) => {
    const fields = new Set<string>();
    return legend.aesthetics.flatMap((aesthetic) => {
      const mapping = byChannel.get(aesthetic);
      const scaledConstant =
        mapping === undefined ? adapter.layerScaledConstant?.(layerIndex, aesthetic) : undefined;
      if (mapping === undefined && scaledConstant === undefined) return [];
      const stat = mapping?.source === "stat";
      const field = mapping?.field;
      if (field !== undefined && !stat) {
        // A second aesthetic of the same field gives each row the same entry.
        if (fields.has(field)) return [];
        fields.add(field);
      }
      return [{ legend, aesthetic, field, scaledConstant, stat }];
    });
  });
}

/** A second slot of one legend goes to the next pass, so its keys stay in the order of the aesthetics. */
function legendLayerPasses(slots: readonly LegendLayerSlot[]): LegendLayerPass[] {
  const passes: LegendLayerPass[] = [];
  const slotCounts = new Map<LegendKeyTargets, number>();
  for (const slot of slots) {
    const index = slotCounts.get(slot.legend) ?? 0;
    slotCounts.set(slot.legend, index + 1);
    const pass = (passes[index] ??= { ...visitedRows(), statSlots: [], rowSlots: [] });
    (slot.stat ? pass.statSlots : pass.rowSlots).push(slot);
  }
  return passes;
}

export function buildLegendEntryKeyIndex(
  adapter: LegendKeyIndexAdapter,
): ReadonlyMap<string, readonly PropertyKey[]> {
  const legends = adapter.legends.flatMap((legend) => legendKeyTargets(adapter, legend) ?? []);
  const passesByLayer = new Map<number, LegendLayerPass[]>();

  /** Read each lineage once (smooth marks share one), then the candidate's own row. */
  const visitRows = (
    visited: VisitedRows,
    candidate: LegendKeyCandidate,
    visit: (rowIndex: number, key: PropertyKey) => void,
  ): void => {
    const visitRow = (rowIndex: number): void => {
      if (visited.rows.has(rowIndex)) return;
      visited.rows.add(rowIndex);
      const key = adapter.semanticKey(rowIndex);
      if (key !== null && key !== undefined) visit(rowIndex, key);
    };
    if (!visited.lineages.has(candidate.lineage)) {
      visited.lineages.add(candidate.lineage);
      for (const rowIndex of adapter.lineageKeys(candidate.lineage)) visitRow(rowIndex);
    }
    if (candidate.rowIndex !== null) visitRow(candidate.rowIndex);
  };

  for (const candidate of adapter.candidates()) {
    let passes = passesByLayer.get(candidate.layerIndex);
    if (passes === undefined) {
      passes = legendLayerPasses(legendLayerSlots(adapter, legends, candidate.layerIndex));
      passesByLayer.set(candidate.layerIndex, passes);
    }
    for (const pass of passes) {
      for (const { legend, aesthetic } of pass.statSlots) {
        const value = candidateChannelValue(candidate, aesthetic);
        const entryIndex =
          value === MISSING_CANDIDATE_VALUE ? undefined : legend.entryIndexFor(value);
        const target = entryIndex === undefined ? undefined : legend.targets.get(entryIndex);
        if (target !== undefined)
          visitRows(target, candidate, (_, key) => {
            target.keys.push(key);
          });
      }
      const { rowSlots } = pass;
      if (rowSlots.length === 0) continue;
      visitRows(pass, candidate, (rowIndex, key) => {
        for (const { legend, field, scaledConstant } of rowSlots) {
          const matched = resolveLegendMatchValue(adapter, field, scaledConstant, rowIndex);
          if (matched.skip) continue;
          const entryIndex = legend.entryIndexFor(matched.value);
          if (entryIndex !== undefined) legend.targets.get(entryIndex)?.keys.push(key);
        }
      });
    }
  }
  return new Map(
    legends.flatMap(({ scale, targets }) =>
      [...targets].map(([entryIndex, { keys }]) => [
        legendIdentityKey({ scale, entryIndex }),
        [...new Set(keys)],
      ]),
    ),
  );
}
