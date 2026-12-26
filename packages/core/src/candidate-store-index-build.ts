import { isAxisValue } from "./candidate-axis-token.js";
import { AUTO_MODE_CODE } from "./candidate-auto-mode.js";
import {
  candidatePrimitiveCount,
  defaultAutoMode,
  isCandidatePrimitive,
  localAnchor,
  primitiveCount,
} from "./candidate-geometry.js";
import type { CandidateStoreOptions, CandidateStyleColumn } from "./candidate-store-types.js";
import type { Scene } from "./scene.js";
import type { CellValue } from "./table.js";

const NO_ROW = 0xffffffff;

type EligiblePrimitives = {
  primitiveIds: Uint32Array;
  semanticIds: Uint32Array;
  rowIds: Uint32Array;
};

/** A date can change in place, so the store keeps its own. */
const ownValue = (value: CellValue): CellValue =>
  value instanceof Date ? new Date(value.getTime()) : value;

function backfillStyle(arr: CellValue[], upto: number): void {
  for (let i = arr.length; i < upto; i++) arr.push(null);
}

function eligiblePrimitives(batch: Scene["batches"][number]): EligiblePrimitives {
  const primitiveIds = new Uint32Array(candidatePrimitiveCount(batch));
  const semanticIds = new Uint32Array(primitiveIds.length);
  const rowIds = new Uint32Array(primitiveIds.length);
  let eligible = 0;
  for (let primitiveIndex = 0; primitiveIndex < primitiveCount(batch); primitiveIndex++) {
    if (!isCandidatePrimitive(batch, primitiveIndex)) continue;
    primitiveIds[eligible] = primitiveIndex;
    semanticIds[eligible] =
      batch.kind === "paths"
        ? (batch.semanticIndex?.[primitiveIndex] ?? primitiveIndex)
        : primitiveIndex;
    rowIds[eligible] = batch.rowIndex[primitiveIndex] ?? NO_ROW;
    eligible++;
  }
  return { primitiveIds, semanticIds, rowIds };
}

function writeStyleColumn(
  target: CellValue[],
  column: CandidateStyleColumn | undefined,
  batchStart: number,
  count: number,
): void {
  if (column === null || column === undefined) return;
  backfillStyle(target, batchStart);
  if (column.kind === "constant") {
    for (let i = 0; i < count; i++) target.push(column.value);
    return;
  }
  const offset = column.offset ?? 0;
  for (let i = 0; i < count; i++) target.push(column.values[offset + i] ?? null);
}

function flushStyle(target: CellValue[], values: CellValue[], batchStart: number): void {
  if (values.every((value) => value === null)) return;
  backfillStyle(target, batchStart);
  for (const value of values) target.push(value);
}

function trimArray<T extends { slice(start: number, end: number): T; length: number }>(
  arr: T,
  n: number,
): T {
  return n === arr.length ? arr : arr.slice(0, n);
}

class CandidateColumnWriter {
  n = 0;
  anyNonFiniteAnchor = false;
  readonly batchIds: Uint32Array;
  readonly primitiveIds: Uint32Array;
  readonly panelIds: Uint32Array;
  readonly rows: Uint32Array;
  readonly series: Uint32Array;
  readonly ranks: Uint32Array;
  readonly sources: Uint32Array;
  readonly lineages: Uint32Array;
  readonly autoModes: Uint8Array;
  readonly xs: Float32Array;
  readonly ys: Float32Array;
  readonly hasX: Uint8Array;
  readonly hasY: Uint8Array;
  readonly xValues: CellValue[] = [];
  readonly yValues: CellValue[] = [];
  readonly colorValues: CellValue[] = [];
  readonly fillValues: CellValue[] = [];
  readonly sizeValues: CellValue[] = [];
  readonly linewidthValues: CellValue[] = [];
  readonly alphaValues: CellValue[] = [];
  readonly shapeValues: CellValue[] = [];
  readonly linetypeValues: CellValue[] = [];

  constructor(capacity: number) {
    this.batchIds = new Uint32Array(capacity);
    this.primitiveIds = new Uint32Array(capacity);
    this.panelIds = new Uint32Array(capacity);
    this.rows = new Uint32Array(capacity);
    this.series = new Uint32Array(capacity);
    this.ranks = new Uint32Array(capacity);
    this.sources = new Uint32Array(capacity);
    this.lineages = new Uint32Array(capacity);
    this.autoModes = new Uint8Array(capacity);
    this.xs = new Float32Array(capacity);
    this.ys = new Float32Array(capacity);
    this.hasX = new Uint8Array(capacity);
    this.hasY = new Uint8Array(capacity);
  }

  #writePosition(
    batch: Scene["batches"][number],
    panel: NonNullable<Scene["panels"][number]>,
    batchIndex: number,
    primitiveIndex: number,
    rowId: number,
    lx: number,
    ly: number,
  ): number {
    const id = this.n;
    this.batchIds[id] = batchIndex;
    this.primitiveIds[id] = primitiveIndex;
    this.panelIds[id] = batch.panelIndex;
    this.rows[id] = rowId;
    this.xs[id] = panel.x + lx;
    this.ys[id] = panel.y + ly;
    if (!Number.isFinite(this.xs[id]) || !Number.isFinite(this.ys[id]))
      this.anyNonFiniteAnchor = true;
    return id;
  }

  #writeAxisValues(id: number, xValue: CellValue, yValue: CellValue): void {
    if (isAxisValue(xValue)) this.hasX[id] = 1;
    if (isAxisValue(yValue)) this.hasY[id] = 1;
    this.xValues.push(ownValue(xValue));
    this.yValues.push(ownValue(yValue));
  }

  writeColumnarBatch(
    batch: Scene["batches"][number],
    panel: NonNullable<Scene["panels"][number]>,
    batchIndex: number,
    eligible: EligiblePrimitives,
    columns: NonNullable<ReturnType<NonNullable<CandidateStoreOptions["datumColumns"]>>>,
  ): void {
    const batchStart = this.n;
    const count = eligible.primitiveIds.length;
    writeStyleColumn(this.colorValues, columns.colorValue, batchStart, count);
    writeStyleColumn(this.fillValues, columns.fillValue, batchStart, count);
    writeStyleColumn(this.sizeValues, columns.sizeValue, batchStart, count);
    writeStyleColumn(this.linewidthValues, columns.linewidthValue, batchStart, count);
    writeStyleColumn(this.alphaValues, columns.alphaValue, batchStart, count);
    writeStyleColumn(this.shapeValues, columns.shapeValue, batchStart, count);
    writeStyleColumn(this.linetypeValues, columns.linetypeValue, batchStart, count);
    for (let i = 0; i < count; i++) {
      const primitiveIndex = eligible.primitiveIds[i]!;
      const rowId = eligible.rowIds[i]!;
      const [lx, ly] = localAnchor(batch, primitiveIndex);
      const id = this.#writePosition(batch, panel, batchIndex, primitiveIndex, rowId, lx, ly);
      this.#writeAxisValues(
        id,
        columns.xValue === null ? null : (columns.xValue[i] ?? null),
        columns.yValue === null ? null : (columns.yValue[i] ?? null),
      );
      const series = columns.seriesId === null ? 0 : (columns.seriesId[i] ?? 0);
      this.series[id] = series;
      this.ranks[id] = columns.seriesRank === null ? series : (columns.seriesRank[i] ?? series);
      const rowIndex = rowId === NO_ROW ? null : rowId;
      this.sources[id] =
        columns.sourceOrder === null
          ? (rowIndex ?? primitiveIndex)
          : (columns.sourceOrder[i] ?? rowIndex ?? primitiveIndex);
      this.lineages[id] = columns.lineage === null ? 0 : (columns.lineage[i] ?? 0);
      const defaultMode = AUTO_MODE_CODE[defaultAutoMode(batch, primitiveIndex)];
      this.autoModes[id] =
        columns.autoMode === null ? defaultMode : (columns.autoMode[i] ?? defaultMode);
      this.n++;
    }
  }

  writeCallbackBatch(
    batch: Scene["batches"][number],
    panel: NonNullable<Scene["panels"][number]>,
    batchIndex: number,
    eligible: EligiblePrimitives,
    options: CandidateStoreOptions,
  ): void {
    const batchStart = this.n;
    const colorValues: CellValue[] = [];
    const fillValues: CellValue[] = [];
    const sizeValues: CellValue[] = [];
    const linewidthValues: CellValue[] = [];
    const alphaValues: CellValue[] = [];
    const shapeValues: CellValue[] = [];
    const linetypeValues: CellValue[] = [];
    for (let i = 0; i < eligible.primitiveIds.length; i++) {
      const primitiveIndex = eligible.primitiveIds[i]!;
      const rowId = eligible.rowIds[i]!;
      const rowIndex = rowId === NO_ROW ? null : rowId;
      const [lx, ly] = localAnchor(batch, primitiveIndex);
      const id = this.n;
      const datum =
        options.datum?.({
          candidateIndex: id,
          batchIndex,
          primitiveIndex: eligible.semanticIds[i]!,
          layerIndex: batch.layerIndex,
          panelIndex: batch.panelIndex,
          rowIndex,
          kind: batch.kind,
          x: panel.x + lx,
          y: panel.y + ly,
        }) ?? {};
      colorValues.push(datum.colorValue ?? null);
      fillValues.push(datum.fillValue ?? null);
      sizeValues.push(datum.sizeValue ?? null);
      linewidthValues.push(datum.linewidthValue ?? null);
      alphaValues.push(datum.alphaValue ?? null);
      shapeValues.push(datum.shapeValue ?? null);
      linetypeValues.push(datum.linetypeValue ?? null);
      this.#writePosition(batch, panel, batchIndex, primitiveIndex, rowId, lx, ly);
      this.#writeAxisValues(id, datum.xValue ?? null, datum.yValue ?? null);
      const series = datum.seriesId ?? 0;
      this.series[id] = series;
      this.ranks[id] = datum.seriesRank ?? series;
      this.sources[id] = datum.sourceOrder ?? rowIndex ?? primitiveIndex;
      this.lineages[id] = datum.lineage ?? 0;
      this.autoModes[id] = AUTO_MODE_CODE[datum.autoMode ?? defaultAutoMode(batch, primitiveIndex)];
      this.n++;
    }
    flushStyle(this.colorValues, colorValues, batchStart);
    flushStyle(this.fillValues, fillValues, batchStart);
    flushStyle(this.sizeValues, sizeValues, batchStart);
    flushStyle(this.linewidthValues, linewidthValues, batchStart);
    flushStyle(this.alphaValues, alphaValues, batchStart);
    flushStyle(this.shapeValues, shapeValues, batchStart);
    flushStyle(this.linetypeValues, linetypeValues, batchStart);
  }

  finish() {
    const n = this.n;
    return {
      n,
      anyNonFiniteAnchor: this.anyNonFiniteAnchor,
      batchIds: trimArray(this.batchIds, n),
      primitiveIds: trimArray(this.primitiveIds, n),
      panelIds: trimArray(this.panelIds, n),
      rows: trimArray(this.rows, n),
      series: trimArray(this.series, n),
      ranks: trimArray(this.ranks, n),
      sources: trimArray(this.sources, n),
      lineages: trimArray(this.lineages, n),
      autoModes: trimArray(this.autoModes, n),
      xs: trimArray(this.xs, n),
      ys: trimArray(this.ys, n),
      hasX: trimArray(this.hasX, n),
      hasY: trimArray(this.hasY, n),
      xValues: this.xValues,
      yValues: this.yValues,
      colorValues: this.colorValues,
      fillValues: this.fillValues,
      sizeValues: this.sizeValues,
      linewidthValues: this.linewidthValues,
      alphaValues: this.alphaValues,
      shapeValues: this.shapeValues,
      linetypeValues: this.linetypeValues,
    };
  }
}

export function populateCandidateColumns(
  scene: Scene,
  options: CandidateStoreOptions,
  uninspectable: ReadonlySet<number> | undefined,
) {
  // Exact candidate count upper bound avoids growable number[] doubling copies.
  let capacity = 0;
  for (const batch of scene.batches) {
    if (scene.panels[batch.panelIndex] === undefined) continue;
    if (uninspectable?.has(batch.layerIndex) === true) continue;
    capacity += candidatePrimitiveCount(batch);
  }
  const writer = new CandidateColumnWriter(capacity);
  for (let batchIndex = 0; batchIndex < scene.batches.length; batchIndex++) {
    const batch = scene.batches[batchIndex]!;
    const panel = scene.panels[batch.panelIndex];
    if (panel === undefined || uninspectable?.has(batch.layerIndex) === true) continue;
    const eligible = eligiblePrimitives(batch);
    const columns =
      options.datumColumns?.({
        batchIndex,
        layerIndex: batch.layerIndex,
        panelIndex: batch.panelIndex,
        primitiveIds: eligible.primitiveIds,
        semanticIds: eligible.semanticIds,
        rowIds: eligible.rowIds,
      }) ?? null;
    if (columns !== null) {
      writer.writeColumnarBatch(batch, panel, batchIndex, eligible, columns);
      continue;
    }
    writer.writeCallbackBatch(batch, panel, batchIndex, eligible, options);
  }
  return writer.finish();
}
