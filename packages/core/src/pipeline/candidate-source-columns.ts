import { defaultAutoMode } from "../candidate-geometry.js";
import type {
  CandidateBatchFacts,
  CandidateDatumColumns,
  CandidateStyleColumn,
} from "../candidate-store.js";
import { AUTO_MODE_CODE } from "../candidate-store-indexes.js";
import type { LineageStore } from "../identity.js";
import type { Scene } from "../scene.js";
import type { CellValue } from "../table.js";
import type { SourceRegistry } from "./source-registry.js";
import type { StyleRead, createRawResolverState } from "./candidate-source-state.js";
import { sourceBackedInspectY, sourceBackedRewritesInspectY } from "./candidate-source-values.js";
import { candidateAutoMode } from "./frame-candidates-auto-mode.js";
import { NO_ROW } from "./types-no-row.js";
import type { FinalizedLayerFrame, LayerBinding, ResolvedColorScale } from "./types.js";

/** All-default columns (binding missing): mirrors the `{}` per-candidate return. */
const EMPTY_DATUM_COLUMNS: CandidateDatumColumns = {
  xValue: null,
  yValue: null,
  colorValue: null,
  fillValue: null,
  sizeValue: null,
  linewidthValue: null,
  alphaValue: null,
  shapeValue: null,
  linetypeValue: null,
  seriesId: null,
  seriesRank: null,
  sourceOrder: null,
  lineage: null,
  autoMode: null,
};

type OrdinalRankScale = NonNullable<ReturnType<typeof createRawResolverState>>["colorOrdinal"];
type RankLookup = ((value: CellValue) => number) | null;
/** The cells of a source column for the marks of a batch. A mark without a source row reads null. */
type Pick = <T>(column: readonly T[]) => readonly (T | null)[];

/** Per-batch memo for ordinal `indexOf`: dense plots repeat values. */
function rankMemo(scale: OrdinalRankScale): ((value: CellValue) => number) | null {
  if (scale === null) return null;
  const memo = new Map<CellValue, number>();
  return (value) => {
    const prior = memo.get(value);
    if (prior !== undefined) return prior;
    const rank = scale.scale.indexOf(value) ?? -1;
    memo.set(value, rank);
    return rank;
  };
}

/** Rank of each mark: its color, else its fill, else its series. */
function seriesRanks(
  rowIds: Uint32Array,
  series: ArrayLike<number>,
  color: readonly CellValue[] | null,
  fill: readonly CellValue[] | null,
  colorRankOf: RankLookup,
  fillRankOf: RankLookup,
): ArrayLike<number> | null {
  if (colorRankOf === null && fillRankOf === null) return null;
  const ranks = new Uint32Array(rowIds.length);
  for (let i = 0; i < ranks.length; i++) {
    if (rowIds[i] === NO_ROW) continue;
    const colorRank = colorRankOf === null || color === null ? -1 : colorRankOf(color[i]!);
    const fillRank = fillRankOf === null || fill === null ? -1 : fillRankOf(fill[i]!);
    ranks[i] = colorRank >= 0 ? colorRank : fillRank >= 0 ? fillRank : series[i]!;
  }
  return ranks;
}

/** Batch autoMode codes: whole-batch answers fill once; only `rule` varies. */
function autoModeColumn(binding: LayerBinding, facts: CandidateBatchFacts): Uint8Array | null {
  const count = facts.primitiveIds.length;
  const first = candidateAutoMode(binding, facts.semanticIds[0] ?? 0);
  // Undefined (spoke/segment → geometry default in the store) and constant
  // modes are whole-batch answers; only `rule` varies within a batch.
  if (first === undefined) return null;
  const code = AUTO_MODE_CODE[first];
  let constant = true;
  for (let i = 1; i < count; i++) {
    if (candidateAutoMode(binding, facts.semanticIds[i]!) !== first) {
      constant = false;
      break;
    }
  }
  if (constant) return new Uint8Array(count).fill(code);
  const column = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    column[i] = AUTO_MODE_CODE[candidateAutoMode(binding, facts.semanticIds[i]!) ?? first]!;
  }
  return column;
}

/**
 * Resolves the marks of a source-backed layer a batch at a time, so a dense
 * layer never makes objects for each mark. A column of the table serves as it is
 * when the batch shows each row in order, one native slice serves a run of rows,
 * and other marks gather their cells. A mark without a source row (`NO_ROW`) takes
 * the defaults of the store, also for constants.
 */
export function createRawCandidateDatumColumnsResolver(input: {
  scene: Scene;
  bindings: readonly LayerBinding[];
  sources: SourceRegistry;
  color: ResolvedColorScale | null;
  fill: ResolvedColorScale | null;
  lineage: LineageStore<number>;
  shared: ReturnType<typeof createRawResolverState>;
  panelFrames: readonly (readonly FinalizedLayerFrame[])[];
  /** Number the series as a stat layer does: from the rows that a filter keeps, in each panel. */
  seriesFromFrame: boolean;
}): (facts: CandidateBatchFacts) => CandidateDatumColumns | null {
  const { scene, bindings, sources, lineage, shared, panelFrames } = input;
  const { stateFor, constantsFor, colorOrdinal, fillOrdinal } = shared;

  /** Lookup from the number of a series in its table to the number that its marks report. */
  const seriesLookup = (facts: CandidateBatchFacts): ((group: number) => number) => {
    if (!input.seriesFromFrame) return (group) => group;
    // A layer reads one source table, so a table number names one series here.
    const { rowIndex, groups } = panelFrames[facts.panelIndex]![facts.layerIndex]!;
    const numbers: number[] = [];
    for (let i = 0; i < rowIndex.length; i++) {
      const located = sources.locate(rowIndex[i]!);
      if (located === null) continue;
      numbers[stateFor(facts.layerIndex, located.table).groups[located.localRow]!] = groups[i]!;
    }
    return (group) => numbers[group] ?? 0;
  };

  /** The y value that a stacked bar reports is its own part of the stack. */
  const inspectY = (
    facts: CandidateBatchFacts,
    y: readonly CellValue[] | null,
  ): readonly CellValue[] | null => {
    const { panelIndex, layerIndex, batchIndex, rowIds, semanticIds } = facts;
    const frame = panelFrames[panelIndex]?.[layerIndex];
    if (y === null || !sourceBackedRewritesInspectY(frame, scene.batches[batchIndex]?.kind))
      return y;
    return y.map((value, i) =>
      rowIds[i] === NO_ROW
        ? null
        : sourceBackedInspectY(
            panelFrames,
            scene,
            { panelIndex, layerIndex, batchIndex, primitiveIndex: semanticIds[i]! },
            value ?? null,
          ),
    );
  };

  return (facts) => {
    const { layerIndex, rowIds } = facts;
    const binding = bindings[layerIndex];
    const count = rowIds.length;
    if (binding === undefined || count === 0) return EMPTY_DATUM_COLUMNS;
    const batch = scene.batches[facts.batchIndex]!;
    // A layer reads one source table, so its first source row names the table of the batch.
    const firstRow = rowIds.find((id) => id !== NO_ROW);
    const located = firstRow === undefined ? null : sources.locate(firstRow);
    const state = located === null ? constantsFor(layerIndex) : stateFor(layerIndex, located.table);
    const tableStart = located === null ? 0 : firstRow! - located.localRow;
    const complete = !rowIds.includes(NO_ROW);
    let inOrder = complete;
    for (let i = 1; inOrder && i < count; i++) inOrder = rowIds[i] === rowIds[i - 1]! + 1;
    const start = rowIds[0]! - tableStart;

    const pick: Pick = (column) => {
      if (inOrder)
        return start === 0 && count === column.length ? column : column.slice(start, start + count);
      const cells = [];
      for (const id of rowIds) cells.push(id === NO_ROW ? null : (column[id - tableStart] ?? null));
      return cells;
    };
    const pickCells = (column: readonly CellValue[] | null) =>
      column === null ? null : pick(column);
    const constant = (value: CellValue | undefined): CandidateStyleColumn => {
      if (value === undefined || value === null) return null;
      if (complete) return { kind: "constant", value };
      return {
        kind: "column",
        values: Array.from(rowIds, (id) => (id === NO_ROW ? null : value)),
      };
    };
    const styleColumn = (style: StyleRead): CandidateStyleColumn =>
      style.column === null
        ? constant(style.constant)
        : { kind: "column", values: pick(style.column) };

    const color = pickCells(state.color);
    const fill = pickCells(state.fill);
    const paintColumn = (
      paint: LayerBinding["color"],
      cells: readonly CellValue[] | null,
    ): CandidateStyleColumn => {
      if (paint.field === null) return constant(paint.scaledConstant ?? paint.constant);
      return cells === null ? null : { kind: "column", values: cells };
    };

    const groups = pick(state.groups);
    const seriesOf = seriesLookup(facts);
    const series =
      inOrder && !input.seriesFromFrame
        ? (groups as readonly number[])
        : Uint32Array.from(groups, (group) => (group === null ? 0 : seriesOf(group)));

    const lineages = new Uint32Array(count);
    for (let i = 0; i < count; i++)
      if (rowIds[i] !== NO_ROW) lineages[i] = lineage.internSingleton(rowIds[i]!);

    const autoMode = autoModeColumn(binding, facts);
    if (autoMode !== null && !complete)
      for (let i = 0; i < count; i++)
        if (rowIds[i] === NO_ROW)
          autoMode[i] = AUTO_MODE_CODE[defaultAutoMode(batch, facts.primitiveIds[i]!)];

    return {
      xValue: pickCells(state.x),
      yValue: inspectY(facts, pickCells(state.y)),
      colorValue: paintColumn(binding.color, color),
      fillValue: paintColumn(binding.fill, fill),
      sizeValue: styleColumn(state.size),
      linewidthValue: styleColumn(state.linewidth),
      alphaValue: styleColumn(state.alpha),
      shapeValue: styleColumn(state.shape),
      linetypeValue: styleColumn(state.linetype),
      seriesId: series,
      seriesRank: seriesRanks(
        rowIds,
        series,
        color,
        fill,
        color === null ? null : rankMemo(colorOrdinal),
        fill === null ? null : rankMemo(fillOrdinal),
      ),
      // The store takes the source row, or the mark itself where there is none.
      sourceOrder: null,
      lineage: lineages,
      autoMode,
    };
  };
}
