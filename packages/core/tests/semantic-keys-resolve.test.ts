import { describe, expect, it } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import type { CellValue } from "../src/index.js";
import {
  INTERACTION_DIAGNOSTIC_CATALOG,
  resolveSemanticKeys,
  resolveSemanticKeysForPlot,
  rowIndexDatumKey,
} from "../src/interaction-entry.js";

type SemanticKeyModelView = Parameters<typeof resolveSemanticKeys>[0]["model"];
type SemanticKeyCandidate = NonNullable<ReturnType<SemanticKeyModelView["candidate"]>>;

function modelView(options: {
  candidates?: SemanticKeyCandidate[];
  rows?: Array<Record<string, CellValue> | null>;
  lineage?: Map<number, readonly number[]>;
  layers?: ReadonlyArray<{ geom: string; params?: Record<string, unknown> }>;
}): SemanticKeyModelView {
  const candidates = options.candidates ?? [];
  const modelRows = options.rows ?? [];
  const lineage = options.lineage ?? new Map<number, readonly number[]>();
  return {
    candidateCount: candidates.length,
    candidate: (id) => candidates[id] ?? null,
    lineagesOf: (ids) => ids.map((id) => candidates[id]?.lineage ?? 0),
    lineageKeys: (lineageId) => lineage.get(lineageId) ?? [],
    row: (rowIndex) => modelRows[rowIndex] ?? null,
    layers: options.layers ?? [],
  };
}

describe("resolveSemanticKeys", () => {
  it("returns empty maps and no diagnostics when datumKey is undefined", () => {
    const priorKeys = new Map<number, PropertyKey>();
    const result = resolveSemanticKeys({
      model: modelView({
        candidates: [{ id: 0, rowIndex: 0, layerIndex: 0, lineage: 0 }],
        rows: [{ id: 1 }],
        lineage: new Map([[0, [0]]]),
      }),
      datumKey: undefined,
      priorKeys,
    });
    expect(result.keys.size).toBe(0);
    expect(result.diagnostics).toEqual([]);
    expect(priorKeys.size).toBe(0);
  });

  it("emits synthetic-rule missing-lineage first when candidates are empty", () => {
    const result = resolveSemanticKeys({
      model: modelView({
        candidates: [],
        layers: [{ geom: "rule", params: { xintercept: 1 } }],
      }),
      datumKey: "id",
      priorKeys: new Map(),
    });
    expect(result.diagnostics).toEqual([
      {
        ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_MISSING_LINEAGE,
        actual: "synthetic rule has no source rows",
      },
    ]);
  });

  it("emits candidate missing-lineage before row key diagnostics", () => {
    const result = resolveSemanticKeys({
      model: modelView({
        candidates: [
          { id: 0, rowIndex: null, layerIndex: 3, lineage: 0 },
          { id: 1, rowIndex: 0, layerIndex: 0, lineage: 1 },
        ],
        rows: [{ id: null }],
        lineage: new Map([
          [0, []],
          [1, [0]],
        ]),
      }),
      datumKey: "id",
      priorKeys: new Map(),
    });
    expect(result.diagnostics.map((d) => d.code)).toEqual([
      "INTERACTION_MISSING_LINEAGE",
      "INTERACTION_INVALID_KEY",
    ]);
    expect(result.diagnostics[0]!.actual).toEqual({ layerIndex: 3, candidateId: 0 });
    expect(result.keys.get(0)).toBeNull();
  });

  it("records field keys and treats symbols as valid", () => {
    const sym = Symbol("s");
    const priorKeys = new Map<number, PropertyKey>();
    const result = resolveSemanticKeys({
      model: modelView({
        candidates: [
          { id: 0, rowIndex: 0, layerIndex: 0, lineage: 0 },
          { id: 1, rowIndex: 1, layerIndex: 0, lineage: 1 },
        ],
        rows: [{ id: "a" }, { id: sym }],
        lineage: new Map([
          [0, [0]],
          [1, [1]],
        ]),
      }),
      datumKey: "id",
      priorKeys,
    });
    expect(result.keys.get(0)).toBe("a");
    expect(result.keys.get(1)).toBe(sym);
    expect(result.diagnostics).toEqual([]);
    expect(priorKeys.get(0)).toBe("a");
    expect(priorKeys.get(1)).toBe(sym);
  });

  it("supports function accessors and invalid key types", () => {
    const result = resolveSemanticKeys({
      model: modelView({
        candidates: [
          { id: 0, rowIndex: 0, layerIndex: 0, lineage: 0 },
          { id: 1, rowIndex: 1, layerIndex: 0, lineage: 1 },
        ],
        rows: [{ n: 1 }, { n: 2 }],
        lineage: new Map([
          [0, [0]],
          [1, [1]],
        ]),
      }),
      datumKey: (row: Record<string, CellValue>, index: number) =>
        index === 0 ? String(row["n"]) : fromAny<PropertyKey>({ bad: true }),
      priorKeys: new Map(),
    });
    expect(result.keys.get(0)).toBe("1");
    expect(result.keys.get(1)).toBeNull();
    expect(result.diagnostics).toEqual([
      {
        ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_INVALID_KEY,
        actual: { bad: true },
      },
    ]);
  });

  it("reads no field of a row for rowIndexDatumKey", () => {
    const calls: Array<[number, string | undefined]> = [];
    const model: SemanticKeyModelView = {
      ...modelView({
        candidates: [
          { id: 0, rowIndex: 2, layerIndex: 0, lineage: 0 },
          { id: 1, rowIndex: 1, layerIndex: 0, lineage: 1 },
        ],
        rows: [{ x: 1 }, null, { x: 3 }],
        lineage: new Map([
          [0, [2, 0]],
          [1, [1]],
        ]),
      }),
      row(rowIndex, field) {
        calls.push([rowIndex, field]);
        return rowIndex === 1 ? null : { x: rowIndex + 1 };
      },
    };
    const result = resolveSemanticKeys({ model, datumKey: rowIndexDatumKey, priorKeys: new Map() });
    expect(calls).toEqual([
      [2, ""],
      [0, ""],
      [1, ""],
    ]);
    expect([...result.keys]).toEqual([
      [2, 2],
      [0, 0],
      [1, null],
    ]);
  });

  it("detects unstable keys against priorKeys and nulls duplicate owners", () => {
    const priorKeys = new Map<number, PropertyKey>([[0, "old"]]);
    const unstable = resolveSemanticKeys({
      model: modelView({
        candidates: [{ id: 0, rowIndex: 0, layerIndex: 0, lineage: 0 }],
        rows: [{ id: "new" }],
        lineage: new Map([[0, [0]]]),
      }),
      datumKey: "id",
      priorKeys,
    });
    expect(unstable.keys.get(0)).toBeNull();
    expect(unstable.diagnostics).toEqual([
      {
        ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_UNSTABLE_KEY,
        actual: { previous: "old", current: "new" },
      },
    ]);
    expect(priorKeys.get(0)).toBe("old");

    const dup = resolveSemanticKeys({
      model: modelView({
        candidates: [
          { id: 0, rowIndex: 0, layerIndex: 0, lineage: 0 },
          { id: 1, rowIndex: 1, layerIndex: 0, lineage: 1 },
        ],
        rows: [{ id: "dup" }, { id: "dup" }],
        lineage: new Map([
          [0, [0]],
          [1, [1]],
        ]),
      }),
      datumKey: "id",
      priorKeys: new Map(),
    });
    expect(dup.keys.get(0)).toBeNull();
    expect(dup.keys.get(1)).toBeNull();
    expect(dup.diagnostics.map((d) => d.code)).toEqual(["INTERACTION_DUPLICATE_KEY"]);
  });

  it("adapts null and live plot models through resolveSemanticKeysForPlot", () => {
    const empty = resolveSemanticKeysForPlot({
      model: null,
      layers: [],
      datumKey: "id",
      priorKeys: new Map(),
    });
    expect(empty.keys.size).toBe(0);
    expect(empty.diagnostics).toEqual([]);

    const priorKeys = new Map<number, PropertyKey>();
    const candidates = [{ id: 0, rowIndex: 0, layerIndex: 0, lineage: 0 }];
    const result = resolveSemanticKeysForPlot({
      model: {
        candidates: {
          size: 1,
          candidate: (id) => candidates[id] ?? null,
          lineagesOf: (ids) => ids.map((id) => candidates[id]?.lineage ?? 0),
        },
        lineage: { keys: (lineageId) => (lineageId === 0 ? [0] : []) },
        row: (rowIndex) => (rowIndex === 0 ? { id: "row-a" } : null),
      },
      layers: [{ geom: "point" }],
      datumKey: "id",
      priorKeys,
    });
    expect(result.keys.get(0)).toBe("row-a");
    expect(priorKeys.get(0)).toBe("row-a");
  });
});
