/**
 * The key resolver and the legend key index need one field of each source row.
 * Their cost must not grow with the number of fields in the data.
 */
import { describe, expect, it, spyOn } from "bun:test";

import { resolveSemanticKeysForPlot } from "../src/interaction-entry.ts";
import { buildLegendEntryKeyIndexForPlot } from "../src/legend-entry-key-index.ts";
import { runPipeline } from "../src/index.ts";
import { ColumnTable } from "../src/table.ts";

const ROWS = 60;
const FIELDS = 30;

function widePlot(ownLayerData: boolean) {
  const values = Array.from({ length: ROWS }, (_, i) => {
    const row: Record<string, number | string> = { id: `k${i}`, x: i, y: i, g: `g${i % 3}` };
    for (let field = 0; field < FIELDS; field++) row[`extra${field}`] = field;
    return row;
  });
  const aes = { x: { field: "x" }, y: { field: "y" }, color: { field: "g" } };
  return runPipeline(
    ownLayerData
      ? { layers: [{ geom: "point", aes, data: { values } }] }
      : { data: { values }, aes, layers: [{ geom: "point" }] },
    { width: 400, height: 300 },
  );
}

describe("reads of one field for each source row", () => {
  for (const ownLayerData of [false, true]) {
    const source = ownLayerData ? "layer data" : "plot data";

    it(`resolves data keys from the key column alone (${source})`, () => {
      const model = widePlot(ownLayerData);
      expect(model.candidates.candidate(0)).not.toBeNull();
      const column = spyOn(ColumnTable.prototype, "column");
      try {
        const { keys, diagnostics } = resolveSemanticKeysForPlot({
          model,
          layers: [{ geom: "point" }],
          datumKey: "id",
          priorKeys: new Map(),
        });
        expect(diagnostics).toEqual([]);
        expect([...keys.values()]).toEqual(Array.from({ length: ROWS }, (_, i) => `k${i}`));
        expect(column.mock.calls.length).toBeLessThanOrEqual(ROWS);
      } finally {
        column.mockRestore();
        model.dispose();
      }
    });

    it(`indexes legend keys from the legend column alone (${source})`, () => {
      const model = widePlot(ownLayerData);
      expect(model.candidates.candidate(0)).not.toBeNull();
      const column = spyOn(ColumnTable.prototype, "column");
      try {
        const index = buildLegendEntryKeyIndexForPlot({ model, semanticKey: (row) => row });
        expect(
          [0, 1, 2].map((entryIndex) => index.keysFor({ scale: "color", entryIndex }).length),
        ).toEqual([20, 20, 20]);
        expect(column.mock.calls.length).toBeLessThanOrEqual(ROWS);
      } finally {
        column.mockRestore();
        model.dispose();
      }
    });

    it(`gives a row with one field on request (${source})`, () => {
      const model = widePlot(ownLayerData);
      expect(model.row(4, "id")).toEqual({ id: "k4" });
      expect(model.row(4, "missing")).toEqual({});
      expect(Object.keys(model.row(4, "toString")!)).toEqual([]);
      expect(model.row(ROWS, "id")).toBeNull();
      expect(model.row(-1, "id")).toBeNull();
      expect(Object.keys(model.row(4)!)).toHaveLength(FIELDS + 4);
      model.dispose();
      expect(model.row(4, "id")).toBeNull();
    });
  }

  it.each<[string | number | symbol, (string | undefined)[]]>([
    ["0", ["0", "0"]],
    [0, [undefined, undefined]],
    [Symbol("id"), [undefined, undefined]],
  ])("asks the model for one field only when the key is a text (%p)", (datumKey, fields) => {
    const asked: (string | undefined)[] = [];
    resolveSemanticKeysForPlot({
      model: {
        candidates: {
          size: 2,
          candidate: (id) => ({ id, rowIndex: id, layerIndex: 0, lineage: id }),
          lineagesOf: (ids) => ids,
        },
        lineage: { keys: (id) => [id] },
        row: (rowIndex, field) => {
          asked.push(field);
          return { "0": `k${rowIndex}` };
        },
      },
      layers: [{ geom: "point" }],
      datumKey,
      priorKeys: new Map(),
    });
    expect(asked).toEqual(fields);
  });

  it("gives a key function the complete row", () => {
    const model = widePlot(false);
    const { keys } = resolveSemanticKeysForPlot({
      model,
      layers: [{ geom: "point" }],
      datumKey: (row: Record<string, unknown>) => `${String(row["id"])}-${String(row["extra7"])}`,
      priorKeys: new Map(),
    });
    expect(keys.get(5)).toBe("k5-7");
    model.dispose();
  });
});
