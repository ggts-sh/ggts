/** A chart reads a few fields of wide data, so the other columns must cost nothing. */
import { describe, expect, it } from "bun:test";

import { runPipeline } from "../src/index.ts";
import { ColumnTable } from "../src/table.ts";
import type { CellValue } from "../src/table.ts";

const FIELDS = 30;

/** Rows that count the reads of each field. */
function countedRows(count: number) {
  const reads = new Map<string, number>();
  const rows = Array.from({ length: count }, (_, index) => {
    const row: Record<string, CellValue> = {
      x: index,
      y: index % 7,
      g: `g${index % 3}`,
      panel: `p${index % 4}`,
    };
    for (let field = 0; field < FIELDS; field++) row[`extra${field}`] = field;
    return new Proxy(row, {
      get(target, key) {
        reads.set(String(key), (reads.get(String(key)) ?? 0) + 1);
        return target[key as string];
      },
    });
  });
  return { rows, reads };
}

describe("ColumnTable columns of rows", () => {
  it("builds a column at its first read and keeps it", () => {
    const { rows, reads } = countedRows(5);
    const table = ColumnTable.fromRows(rows);
    expect(table.fields).toHaveLength(FIELDS + 4);
    expect(table.has("extra3")).toBe(true);
    expect(reads.size).toBe(0);
    const column = table.column("x");
    expect(column).toEqual([0, 1, 2, 3, 4]);
    expect(table.column("x")).toBe(column);
    expect(table.columns()["x"]).toBe(column);
    expect([...reads]).toEqual([["x", 5]]);
  });

  it("fills absent cells with null in columns and in rows", () => {
    const table = ColumnTable.fromRows([
      { b: 1, a: undefined as unknown as null },
      { c: "x", a: 0 },
    ]);
    expect(table.fields).toEqual(["b", "a", "c"]);
    expect({ ...table.columns() }).toEqual({ b: [1, null], a: [null, 0], c: [null, "x"] });
    expect(table.row(0)).toEqual({ b: 1, a: null, c: null });
    expect(Object.keys(table.row(1))).toEqual(["b", "a", "c"]);
    expect(table.row(1, "b")).toEqual({ b: null });
    expect(table.row(1, "missing")).toEqual({});
  });

  it("reads a row without building columns, also through a subset", () => {
    const { rows, reads } = countedRows(6);
    const subset = ColumnTable.fromRows(rows).subset([5, 2]).subset([1]);
    expect(subset.fields).toHaveLength(FIELDS + 4);
    expect(subset.row(0)["x"]).toBe(2);
    expect(Math.max(...reads.values())).toBe(1);
    expect(subset.column("y")).toEqual([2]);
  });

  it("gives the same rows for data in columns", () => {
    const table = ColumnTable.fromColumns({ x: [1, 2], g: ["a", null] });
    expect(table.row(1)).toEqual({ x: 2, g: null });
    expect(table.subset([1]).row(0, "g")).toEqual({ g: null });
  });

  for (const facet of [false, true])
    it(`reads only the mapped fields for a ${facet ? "faceted " : ""}chart and its rows`, () => {
      const { rows, reads } = countedRows(60);
      const model = runPipeline(
        {
          data: { values: rows },
          aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "g" } },
          layers: [{ geom: "point" }],
          ...(facet && { facet: { wrap: "panel" } }),
        } as Parameters<typeof runPipeline>[0],
        { width: 400, height: 300 },
      );
      expect(model.candidates.nearest(100, 100, { mode: "xy", maxDistance: 500 })).not.toBeNull();
      expect(reads.get("x")).toBeGreaterThan(0);
      expect([...reads.keys()].filter((name) => name.startsWith("extra"))).toEqual([]);
      expect(model.row(7)).toMatchObject({ x: 7, extra0: 0, extra29: 29 });
      expect(reads.get("extra0")).toBe(1);
      model.dispose();
      expect(model.row(7)).toBeNull();
    });

  it("keeps a field with the name __proto__", () => {
    const table = ColumnTable.fromRows([JSON.parse('{"__proto__":"x","a":1}')]);
    expect(table.fields).toEqual(["__proto__", "a"]);
    expect(Object.entries(table.row(0))).toEqual([
      ["__proto__", "x"],
      ["a", 1],
    ]);
    expect(Object.entries(table.row(0, "__proto__"))).toEqual([["__proto__", "x"]]);
  });
});
