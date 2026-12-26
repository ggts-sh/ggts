import { AUTO_MODES } from "./candidate-auto-mode.js";
import { canonicalAxisToken } from "./candidate-axis-token.js";
import { createLazyCandidateAxisGroups } from "./candidate-store-axis-groups.js";
import { populateCandidateColumns } from "./candidate-store-index-build.js";
import { createLazyCandidateOrders, type CandidateOrders } from "./candidate-store-orders.js";
import type {
  CandidateFacts,
  CandidateStore,
  CandidateStoreOptions,
} from "./candidate-store-types.js";
import type { GeometryBatch, Scene, ScenePanel } from "./scene.js";
import type { CellValue } from "./table.js";

const NO_ROW = 0xffffffff;

/**
 * Compact candidate identity table owning typed arrays, lazy sorted orders,
 * and lazy axis-group buckets. Style and lineage metadata stay internal behind
 * {@link fact}.
 */
export class CandidateTable {
  readonly scene: Scene;
  readonly epoch: number;
  readonly flip: boolean;
  readonly hitTolerance: number;
  readonly n: number;
  readonly batchIds: Uint32Array;
  readonly primitiveIds: Uint32Array;
  readonly panelIds: Uint32Array;
  readonly lineages: Uint32Array;
  readonly autoModes: Uint8Array;
  readonly xs: Float32Array;
  readonly ys: Float32Array;
  /** 1 for each mark that has a value on the axis. */
  readonly hasX: Uint8Array;
  readonly hasY: Uint8Array;
  /** Sorted orders, each built at its first use, never at the first hover on points. */
  readonly orders: CandidateOrders;
  /** Resolve groups through tables built on first group query, never first hover. */
  readonly group: CandidateStore["group"];

  readonly #rows: Uint32Array;
  readonly #series: Uint32Array;
  readonly #ranks: Uint32Array;
  readonly #sources: Uint32Array;
  readonly #xValues: CellValue[];
  readonly #yValues: CellValue[];
  readonly #colorValues: CellValue[];
  readonly #fillValues: CellValue[];
  readonly #sizeValues: CellValue[];
  readonly #linewidthValues: CellValue[];
  readonly #alphaValues: CellValue[];
  readonly #shapeValues: CellValue[];
  readonly #linetypeValues: CellValue[];

  constructor(scene: Scene, options: CandidateStoreOptions = {}) {
    this.scene = scene;
    this.epoch = options.epoch ?? 0;
    this.flip = options.flip ?? false;
    this.hitTolerance = options.hitTolerance ?? 3;
    const cols = populateCandidateColumns(scene, options, options.uninspectableLayers);
    this.n = cols.n;
    this.batchIds = cols.batchIds;
    this.primitiveIds = cols.primitiveIds;
    this.panelIds = cols.panelIds;
    this.lineages = cols.lineages;
    this.autoModes = cols.autoModes;
    this.xs = cols.xs;
    this.ys = cols.ys;
    this.hasX = cols.hasX;
    this.hasY = cols.hasY;
    this.#rows = cols.rows;
    this.#series = cols.series;
    this.#ranks = cols.ranks;
    this.#sources = cols.sources;
    this.#xValues = cols.xValues;
    this.#yValues = cols.yValues;
    this.#colorValues = cols.colorValues;
    this.#fillValues = cols.fillValues;
    this.#sizeValues = cols.sizeValues;
    this.#linewidthValues = cols.linewidthValues;
    this.#alphaValues = cols.alphaValues;
    this.#shapeValues = cols.shapeValues;
    this.#linetypeValues = cols.linetypeValues;

    this.orders = createLazyCandidateOrders({
      n: cols.n,
      panelIds: cols.panelIds,
      xs: cols.xs,
      ys: cols.ys,
      anyNonFiniteAnchor: cols.anyNonFiniteAnchor,
    });
    this.group = createLazyCandidateAxisGroups({
      scene,
      n: cols.n,
      flip: this.flip,
      batchIds: cols.batchIds,
      panelIds: cols.panelIds,
      ranks: cols.ranks,
      series: cols.series,
      sources: cols.sources,
      hasX: cols.hasX,
      hasY: cols.hasY,
      xs: cols.xs,
      ys: cols.ys,
      xValues: cols.xValues,
      yValues: cols.yValues,
      logicalValue: (id, axis) => this.#logicalValue(id, axis),
    });
  }

  batchAt(id: number): GeometryBatch {
    return this.scene.batches[this.batchIds[id]!]!;
  }

  panelAt(id: number): ScenePanel {
    return this.scene.panels[this.panelIds[id]!]!;
  }

  outsidePanel(panelIndex: number, px: number, py: number): boolean {
    const panel = this.scene.panels[panelIndex];
    return (
      panel === undefined ||
      (panel.clip !== false &&
        (px < panel.x || px > panel.x + panel.width || py < panel.y || py > panel.y + panel.height))
    );
  }

  #logicalValue(id: number, axis: "x" | "y"): CellValue {
    const value = (axis === "x" ? this.#xValues : this.#yValues)[id]!;
    if (value instanceof Date) return new Date(value.getTime());
    return Object.is(value, -0) ? 0 : value;
  }

  fact(id: number): CandidateFacts | null {
    if (!Number.isInteger(id) || id < 0 || id >= this.n) return null;
    const batchIndex = this.batchIds[id]!;
    const batch = this.scene.batches[batchIndex]!;
    const panelIndex = this.panelIds[id]!;
    const raw = this.#rows[id]!;
    const xValue = this.#logicalValue(id, "x");
    const yValue = this.#logicalValue(id, "y");
    return {
      candidateIndex: id,
      id,
      epoch: this.epoch,
      batchIndex,
      primitiveIndex: this.primitiveIds[id]!,
      layerIndex: batch.layerIndex,
      panelIndex,
      panelId: this.scene.panels[panelIndex]!.id,
      rowIndex: raw === NO_ROW ? null : raw,
      kind: batch.kind,
      x: this.xs[id]!,
      y: this.ys[id]!,
      xValue,
      yValue,
      colorValue: this.#colorValues[id] ?? null,
      fillValue: this.#fillValues[id] ?? null,
      sizeValue: this.#sizeValues[id] ?? null,
      linewidthValue: this.#linewidthValues[id] ?? null,
      alphaValue: this.#alphaValues[id] ?? null,
      shapeValue: this.#shapeValues[id] ?? null,
      linetypeValue: this.#linetypeValues[id] ?? null,
      xToken: canonicalAxisToken(xValue),
      yToken: canonicalAxisToken(yValue),
      seriesId: this.#series[id]!,
      seriesRank: this.#ranks[id]!,
      sourceOrder: this.#sources[id]!,
      lineage: this.lineages[id]!,
      autoMode: AUTO_MODES[this.autoModes[id]!]!,
    };
  }
}

/** Build candidate identity tables. Sorted orders and group() buckets wait for first use. */
export function buildCandidateTable(
  scene: Scene,
  options: CandidateStoreOptions = {},
): CandidateTable {
  return new CandidateTable(scene, options);
}
