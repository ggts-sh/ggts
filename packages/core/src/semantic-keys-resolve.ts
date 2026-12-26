/**
 * Pure resolveSemanticKeys: durable row keys + interaction diagnostics.
 * Source identity / epoch tokens: semantic-source-identity.ts,
 * semantic-data-identity.ts.
 */
import type { CellValue } from "./table.js";

import type { InteractionDiagnostic } from "./interaction-diagnostics.js";
import { INTERACTION_DIAGNOSTIC_CATALOG } from "./interaction-diagnostics.js";
import type { Scene } from "./scene.js";

type SemanticKeyCandidate = {
  readonly id: number;
  readonly rowIndex: number | null;
  readonly layerIndex: number;
  readonly lineage: number;
};

type SemanticKeyLayer = {
  readonly geom: string;
  readonly params?: Record<string, unknown> | undefined;
};

/** Narrow model surface needed for key resolution (no RenderModel import). */
type SemanticKeyModelView = {
  readonly candidateCount: number;
  candidate(id: number): SemanticKeyCandidate | null;
  lineagesOf(ids: Uint32Array): Uint32Array;
  lineageKeys(lineageId: number): Iterable<number> & { readonly length?: number };
  row(rowIndex: number, field?: string): Record<string, CellValue> | null;
  readonly layers: readonly SemanticKeyLayer[];
};

export type ResolveSemanticKeysInput = {
  readonly model: SemanticKeyModelView;
  readonly datumKey:
    | string
    | number
    | symbol
    | ((row: never, index: number) => PropertyKey)
    | undefined;
  /**
   * Source row → last key, for the current data and spec. This function writes to
   * it in place. The caller starts a new map when the data or the spec is replaced.
   */
  readonly priorKeys: Map<number, PropertyKey>;
};

export type ResolveSemanticKeysResult = {
  readonly keys: Map<number, PropertyKey | null>;
  readonly diagnostics: InteractionDiagnostic[];
};

/** The key of a row in a chart without an `id` column or an explicit identity. */
export function rowIndexDatumKey(_row: Record<string, CellValue>, index: number): PropertyKey {
  return index;
}

/** Empty semantic-key bag when there is no render model. */
function emptySemanticKeysResult(): ResolveSemanticKeysResult {
  return {
    keys: new Map<number, PropertyKey | null>(),
    diagnostics: [],
  };
}

export type SemanticKeysPlotModel = {
  readonly candidates: {
    readonly size: number;
    candidate(id: number): SemanticKeyCandidate | null;
    lineagesOf(ids: Uint32Array): Uint32Array;
  };
  readonly lineage: { keys: SemanticKeyModelView["lineageKeys"] };
  row(rowIndex: number, field?: string): Record<string, CellValue> | null;
};

/**
 * Resolve semantic keys for a GGPlot host: null model → empty bag; else adapt
 * the render model into `SemanticKeyModelView` and call `resolveSemanticKeys`.
 */
export function resolveSemanticKeysForPlot(input: {
  readonly model: SemanticKeysPlotModel | null;
  readonly layers: readonly SemanticKeyLayer[];
  readonly datumKey: ResolveSemanticKeysInput["datumKey"];
  readonly priorKeys: Map<number, PropertyKey>;
}): ResolveSemanticKeysResult {
  if (input.model === null) return emptySemanticKeysResult();
  const model = input.model;
  const { candidates } = model;
  return resolveSemanticKeys({
    model: {
      candidateCount: candidates.size,
      candidate: (id) => candidates.candidate(id),
      lineagesOf: (ids) => candidates.lineagesOf(ids),
      lineageKeys: (lineageId) => model.lineage.keys(lineageId),
      row: (rowIndex, field) => model.row(rowIndex, field),
      layers: input.layers,
    },
    datumKey: input.datumKey,
    priorKeys: input.priorKeys,
  });
}

function sourceRowsForSemanticKeys(
  model: SemanticKeyModelView,
  diagnostics: InteractionDiagnostic[],
): Set<number> {
  const sourceRows = new Set<number>();
  if (
    model.candidateCount === 0 &&
    model.layers.some(
      (layer) =>
        layer.geom === "rule" &&
        (layer.params?.["xintercept"] !== undefined || layer.params?.["yintercept"] !== undefined),
    )
  )
    diagnostics.push({
      ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_MISSING_LINEAGE,
      actual: "synthetic rule has no source rows",
    });

  const lineageEmpty = new Map<number, boolean>();
  const lineages = model.lineagesOf(new Uint32Array(model.candidateCount).map((_, id) => id));
  for (let id = 0; id < model.candidateCount; id++) {
    const lineageId = lineages[id]!;
    let empty = lineageEmpty.get(lineageId);
    if (empty === false) continue;
    let rows: (Iterable<number> & { readonly length?: number }) | undefined;
    if (empty === undefined) {
      rows = model.lineageKeys(lineageId);
      // Single-row lineages include the mark's own row, so no candidate facts are needed.
      if (rows.length === 1) {
        for (const rowIndex of rows) sourceRows.add(rowIndex);
        lineageEmpty.set(lineageId, false);
        continue;
      }
    }
    const candidate = model.candidate(id);
    if (candidate === null) continue;
    if (candidate.rowIndex !== null) sourceRows.add(candidate.rowIndex);
    if (empty === undefined) {
      empty = true;
      for (const rowIndex of rows!) {
        empty = false;
        sourceRows.add(rowIndex);
      }
      lineageEmpty.set(lineageId, empty);
    }
    if (candidate.rowIndex === null && empty)
      diagnostics.push({
        ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_MISSING_LINEAGE,
        actual: { layerIndex: candidate.layerIndex, candidateId: candidate.id },
      });
  }
  return sourceRows;
}

/**
 * Resolve durable semantic keys for interaction, emitting diagnostics in
 * encounter order: synthetic-rule missing lineage, per-candidate missing
 * lineage, then per-row invalid / unstable / duplicate key diagnostics.
 */
export function resolveSemanticKeys(input: ResolveSemanticKeysInput): ResolveSemanticKeysResult {
  const keys = new Map<number, PropertyKey | null>();
  const diagnostics: InteractionDiagnostic[] = [];
  const { model, datumKey, priorKeys } = input;
  if (datumKey === undefined) return { keys, diagnostics };

  const byIndex = datumKey === rowIndexDatumKey;
  // Another key function needs the complete row. The index needs only to know that the row exists.
  const keyField = typeof datumKey === "string" ? datumKey : byIndex ? "" : undefined;
  const owners = new Map<PropertyKey, number>();
  // Expand each lineage id once. Smooth / aggregate eval-grid marks share one
  // membership array across C marks (#1140) — re-spreading was O(C·L).
  const sourceRows = sourceRowsForSemanticKeys(model, diagnostics);

  for (const rowIndex of sourceRows) {
    const row = model.row(rowIndex, keyField);
    if (byIndex && row !== null) {
      keys.set(rowIndex, rowIndex);
      continue;
    }
    const value =
      row === null
        ? null
        : typeof datumKey === "function"
          ? (datumKey as (row: Record<string, CellValue>, index: number) => PropertyKey)(
              row,
              rowIndex,
            )
          : row[datumKey as string];
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "symbol") {
      keys.set(rowIndex, null);
      diagnostics.push({
        ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_INVALID_KEY,
        actual: value,
      });
      continue;
    }
    if (row !== null) {
      const priorKey = priorKeys.get(rowIndex);
      if (priorKey !== undefined && priorKey !== value) {
        keys.set(rowIndex, null);
        diagnostics.push({
          ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_UNSTABLE_KEY,
          actual: { previous: priorKey, current: value },
        });
        continue;
      }
      priorKeys.set(rowIndex, value);
    }
    const prior = owners.get(value);
    if (prior !== undefined && prior !== rowIndex) {
      keys.set(prior, null);
      keys.set(rowIndex, null);
      diagnostics.push({
        ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_DUPLICATE_KEY,
        actual: value,
      });
    } else {
      owners.set(value, rowIndex);
      keys.set(rowIndex, value);
    }
  }
  return { keys, diagnostics };
}

/** The numbers that connect the marks of a batch to rows. Only paths have the last three. */
type MarkIds = Pick<Scene["batches"][number], "kind" | "layerIndex" | "panelIndex" | "rowIndex"> & {
  readonly frameRowIndex?: Uint32Array;
  readonly semanticIndex?: Uint32Array;
  readonly semanticAnchors?: Uint8Array;
  readonly pathOffsets?: Uint32Array;
};

function sameIds(a?: ArrayLike<number>, b?: ArrayLike<number>): boolean {
  if (a === undefined || b === undefined) return a === b;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function sameBatches(
  a: readonly MarkIds[],
  b: readonly MarkIds[],
  same: (batch: MarkIds, other: MarkIds) => boolean,
): boolean {
  return (
    a.length === b.length &&
    a.every((batch, i) => {
      const other = b[i]!;
      return (
        batch.kind === other.kind &&
        batch.layerIndex === other.layerIndex &&
        batch.panelIndex === other.panelIndex &&
        sameIds(batch.frameRowIndex, other.frameRowIndex) &&
        same(batch, other)
      );
    })
  );
}

/** A curved path has helper points between its marks, more in a larger size. */
const withoutHelpers = ({ semanticAnchors: anchors }: MarkIds, ids?: Uint32Array) =>
  anchors === undefined ? ids : ids?.filter((_, vertex) => anchors[vertex] !== 0);

/**
 * True when two sizes of one chart show the same rows, so that its row keys stay as they are.
 * Another size can hide other labels. Pass a copy of the list of an older size: `dispose()`
 * empties the list of its model.
 */
export function sameSourceRows(a: Scene["batches"], b: Scene["batches"]): boolean {
  return sameBatches(a, b, (batch, other) =>
    (["rowIndex", "semanticIndex"] as const).every((ids) =>
      sameIds(withoutHelpers(batch, batch[ids]), withoutHelpers(other, other[ids])),
    ),
  );
}

/**
 * True when two sizes of one chart have the same marks with the same numbers, so that only their
 * places differ. A path in polar coordinates has other numbers in each size.
 */
export function sameMarks(a: Scene["batches"], b: Scene["batches"]): boolean {
  return sameBatches(a, b, (batch, other) =>
    (["rowIndex", "semanticIndex", "semanticAnchors", "pathOffsets"] as const).every((ids) =>
      sameIds(batch[ids], other[ids]),
    ),
  );
}

/**
 * Pure epoch state tracking `(rows, datumKey)` `priorKeys` ownership and a
 * defensive `scene.batches` snapshot (ADR-0011 `RenderModel.dispose()` clears
 * `scene.batches` in place).
 */
export type SemanticKeysEpoch = {
  readonly rows: unknown;
  readonly datumKey: ResolveSemanticKeysInput["datumKey"];
  readonly priorKeys: Map<number, PropertyKey>;
  readonly prepared: unknown;
  readonly batches: Scene["batches"];
  readonly rowsEpoch: object;
  readonly marksEpoch: object;
};

/** Initial empty semantic-key epoch state. */
export function createSemanticKeysEpoch(): SemanticKeysEpoch {
  return {
    rows: undefined,
    datumKey: undefined,
    priorKeys: new Map<number, PropertyKey>(),
    prepared: null,
    batches: [],
    rowsEpoch: {},
    marksEpoch: {},
  };
}

/**
 * Advance semantic-key epoch state for a new render or resize.
 * Resets `priorKeys` whenever `rows` or `datumKey` changes (preventing false
 * `INTERACTION_UNSTABLE_KEY` diagnostics on strategy changes) and snapshots
 * `batches` internally so in-place `dispose()` clearing never corrupts later
 * comparisons.
 */
export function advanceSemanticKeys(
  prev: SemanticKeysEpoch,
  input: {
    readonly rows: unknown;
    readonly datumKey: ResolveSemanticKeysInput["datumKey"];
    readonly prepared: unknown;
    readonly batches: Scene["batches"] | undefined;
  },
): SemanticKeysEpoch {
  const { rows, datumKey, prepared } = input;
  const resetPrior = !Object.is(prev.rows, rows) || !Object.is(prev.datumKey, datumKey);
  const batches = input.batches === undefined ? [] : [...input.batches];
  const rowsSame = sameSourceRows(prev.batches, batches);
  const samePrepared = prev.prepared === prepared;
  const marksSame = samePrepared && sameMarks(prev.batches, batches);
  if (!resetPrior && samePrepared && rowsSame && marksSame) return prev;
  return {
    rows,
    datumKey,
    priorKeys: resetPrior ? new Map<number, PropertyKey>() : prev.priorKeys,
    prepared,
    batches,
    rowsEpoch: rowsSame ? prev.rowsEpoch : {},
    marksEpoch: marksSame ? prev.marksEpoch : {},
  };
}
