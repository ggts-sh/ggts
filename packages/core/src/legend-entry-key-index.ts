/**
 * Pure legend entry → semantic-key index builders returning an opaque
 * structured-identity `LegendEntryKeyIndex` (no `"${scale}:${entryIndex}"` keys).
 *
 * Step bin lookup and single-row step resolution live in `legend-step-lookup.ts`.
 */
import { iterateCandidates, type CandidateLookup } from "./host-selection.js";
import { legendValueToken } from "./legend-filter-entries.js";
import {
  createLegendEntryKeyIndex,
  EMPTY_LEGEND_ENTRY_KEY_INDEX,
  type LegendEntryIdentity,
  type LegendEntryKeyIndex,
} from "./legend-focus.js";
import {
  binnedScaleForSlot,
  buildStepLegendTarget,
  indexLayerFieldsByChannel,
  type LegendMappedField,
  type LegendScaleSlots,
} from "./legend-step-lookup.js";
import type { BinnedColorScale } from "./scales/non-position-color.js";
import type { SceneLegend, SceneLegendEntry } from "./scene.js";
import type { CellValue } from "./table.js";

/** First-match entryIndex map for one discrete legend (findIndex semantics). */
function buildEntryIndexByToken(entries: readonly SceneLegendEntry[]): ReadonlyMap<string, number> {
  const byToken = new Map<string, number>();
  for (let entryIndex = 0; entryIndex < entries.length; entryIndex++) {
    const token = legendValueToken(entries[entryIndex]!.value);
    if (!byToken.has(token)) byToken.set(token, entryIndex);
  }
  return byToken;
}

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

/**
 * Narrow adapter for `buildLegendEntryKeyIndex`.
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
 * Host surface for legend entry key indexing (null model → empty index).
 * Candidate walk is id-ascending via `iterateCandidates` (first-seen key order).
 */
export type LegendKeyIndexPlotModel = {
  readonly scene: { readonly legends: readonly SceneLegend[] };
  readonly candidates: CandidateLookup<LegendKeyCandidate>;
  readonly layerFields: ReadonlyArray<ReadonlyArray<LegendMappedField> | undefined>;
  readonly layerScaledConstants: ReadonlyArray<Readonly<Record<string, unknown>> | undefined>;
  readonly scales?: LegendScaleSlots;
  readonly lineage: { keys(lineageId: number): Iterable<number> };
  row(rowIndex: number, field?: string): Record<string, CellValue> | null;
};

/**
 * Build the opaque legend entry → semantic keys index for a plot model.
 * Hosts keep `semanticKey` as a callback so reactive tracking follows key updates.
 */
export function buildLegendEntryKeyIndexForPlot(input: {
  readonly model: LegendKeyIndexPlotModel | null;
  readonly semanticKey: (rowIndex: number) => PropertyKey | null | undefined;
}): LegendEntryKeyIndex {
  if (input.model === null) return EMPTY_LEGEND_ENTRY_KEY_INDEX;
  const model = input.model;
  return buildLegendEntryKeyIndex({
    legends: model.scene.legends,
    candidates: function* () {
      for (const candidate of iterateCandidates(model.candidates)) yield candidate;
    },
    layerFields: (layerIndex) => model.layerFields[layerIndex],
    layerScaledConstant: (layerIndex, channel) => model.layerScaledConstants[layerIndex]?.[channel],
    binnedScale: (scale) => binnedScaleForSlot(model.scales, scale),
    lineageKeys: (lineageId) => model.lineage.keys(lineageId),
    row: (rowIndex, name) => model.row(rowIndex, name),
    semanticKey: input.semanticKey,
  });
}

const MISSING_CANDIDATE_VALUE = Symbol("missing-candidate-value");

function candidateChannelValue(candidate: LegendKeyCandidate, channel: string): unknown {
  switch (channel) {
    case "color":
      return candidate.colorValue ?? MISSING_CANDIDATE_VALUE;
    case "fill":
      return candidate.fillValue ?? MISSING_CANDIDATE_VALUE;
    case "size":
      return candidate.sizeValue ?? MISSING_CANDIDATE_VALUE;
    case "linewidth":
      return candidate.linewidthValue ?? MISSING_CANDIDATE_VALUE;
    case "alpha":
      return candidate.alphaValue ?? MISSING_CANDIDATE_VALUE;
    case "shape":
      return candidate.shapeValue ?? MISSING_CANDIDATE_VALUE;
    case "linetype":
      return candidate.linetypeValue ?? MISSING_CANDIDATE_VALUE;
    default:
      return MISSING_CANDIDATE_VALUE;
  }
}

/** Rows and lineages already read by a pass or by a stat entry target. */
type VisitedRows = { readonly lineages: Set<number>; readonly rows: Set<number> };
type LegendTarget = VisitedRows & { readonly keys: PropertyKey[] };

type LegendKeyTargets = {
  readonly scale: LegendEntryIdentity["scale"];
  readonly aesthetics: readonly string[];
  readonly entryIndexFor: (value: unknown) => number | undefined;
  readonly targets: ReadonlyMap<number, LegendTarget>;
};

type LegendLayerSlot = {
  readonly legend: LegendKeyTargets;
  readonly aesthetic: string;
  readonly field: string | undefined;
  readonly scaledConstant: unknown;
  readonly stat: boolean;
};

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
): LegendKeyTargets | undefined {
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
  const stepTarget = buildStepLegendTarget(sceneLegend, (scale) => adapter.binnedScale?.(scale));
  if (stepTarget === undefined) return undefined;
  return {
    scale: stepTarget.scale,
    aesthetics: stepTarget.aesthetics,
    entryIndexFor: stepTarget.entryIndexFor,
    targets: new Map(
      stepTarget.lookup.map(({ entryIndex }) => [entryIndex, { ...visitedRows(), keys: [] }]),
    ),
  };
}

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
        if (fields.has(field)) return [];
        fields.add(field);
      }
      return [{ legend, aesthetic, field, scaledConstant, stat }];
    });
  });
}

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

/**
 * Build the discrete/stepped legend entry → semantic key index behind an
 * opaque structured-identity `LegendEntryKeyIndex`.
 */
export function buildLegendEntryKeyIndex(adapter: LegendKeyIndexAdapter): LegendEntryKeyIndex {
  const legends = adapter.legends.flatMap((legend) => legendKeyTargets(adapter, legend) ?? []);
  const passesByLayer = new Map<number, LegendLayerPass[]>();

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
  return createLegendEntryKeyIndex(
    legends.flatMap(({ scale, targets }) =>
      [...targets].map(
        ([entryIndex, { keys }]) => [{ scale, entryIndex }, [...new Set(keys)]] as const,
      ),
    ),
  );
}
