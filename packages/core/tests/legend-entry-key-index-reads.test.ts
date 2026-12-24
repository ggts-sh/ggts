import { describe, expect, it } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import { buildLegendEntryKeyIndex } from "../src/legend-entry-key-index.ts";

type Adapter = Parameters<typeof buildLegendEntryKeyIndex>[0];

describe("buildLegendEntryKeyIndex row reads", () => {
  it("reads each source row once when the lineages of a layer overlap", () => {
    const rowCount = 40;
    let rowReads = 0;
    let keyReads = 0;
    const index = buildLegendEntryKeyIndex({
      legends: [
        {
          type: "discrete",
          scale: "color",
          entries: ["a", "b"].map((value) => ({ value, label: value })),
        },
      ] as unknown as Adapter["legends"],
      // Candidate n represents the rows 0..n, as cumulative marks do.
      candidates: () =>
        Array.from({ length: rowCount }, (_, id) => ({ layerIndex: 0, lineage: id, rowIndex: id })),
      layerFields: () => [{ channel: "color", field: "g" }],
      lineageKeys: (lineage) => Array.from({ length: lineage + 1 }, (_, row) => row),
      row: (rowIndex) => {
        rowReads++;
        return { g: rowIndex % 2 === 0 ? "a" : "b" };
      },
      semanticKey: (rowIndex) => {
        keyReads++;
        return rowIndex;
      },
    });
    const rows = Array.from({ length: rowCount }, (_, row) => row);
    expect([...index]).toEqual([
      ["color:0", rows.filter((row) => row % 2 === 0)],
      ["color:1", rows.filter((row) => row % 2 === 1)],
    ]);
    expect({ rowReads, keyReads }).toEqual({ rowReads: rowCount, keyReads: rowCount });
  });

  it("resolves the key of a row once for all legends of a layer", () => {
    const rows = Array.from({ length: 30 }, (_, row) => ({
      g: "ab"[row % 2]!,
      h: "cd"[(row % 3) % 2]!,
    }));
    let keyReads = 0;
    const legend = (scale: string, values: string[]) => ({
      type: "discrete",
      scale,
      entries: values.map((value) => ({ value, label: value })),
    });
    const index = buildLegendEntryKeyIndex({
      legends: fromAny([legend("color", ["a", "b"]), legend("shape", ["c", "d"])]),
      candidates: () => rows.map((_, id) => ({ layerIndex: 0, lineage: id, rowIndex: id })),
      layerFields: () => [
        { channel: "color", field: "g" },
        { channel: "shape", field: "h" },
      ],
      lineageKeys: (lineage) => [lineage],
      row: (rowIndex) => rows[rowIndex]!,
      semanticKey: (rowIndex) => {
        keyReads++;
        return rowIndex;
      },
    });
    const rowsWith = (field: "g" | "h", value: string) =>
      rows.flatMap((row, id) => (row[field] === value ? [id] : []));
    expect([...index]).toEqual([
      ["color:0", rowsWith("g", "a")],
      ["color:1", rowsWith("g", "b")],
      ["shape:0", rowsWith("h", "c")],
      ["shape:1", rowsWith("h", "d")],
    ]);
    expect(keyReads).toBe(rows.length);
  });

  it("reads the field of a row once when a legend shows it with two aesthetics", () => {
    let rowReads = 0;
    const index = buildLegendEntryKeyIndex({
      legends: fromAny([
        {
          type: "discrete",
          scale: "color",
          aesthetics: ["color", "shape"],
          entries: ["a", "b"].map((value) => ({ value, label: value })),
        },
      ]),
      candidates: () => [0, 1, 2, 3].map((id) => ({ layerIndex: 0, lineage: id, rowIndex: id })),
      layerFields: () => [
        { channel: "color", field: "g" },
        { channel: "shape", field: "g" },
      ],
      lineageKeys: (lineage) => [lineage],
      row: (rowIndex) => {
        rowReads++;
        return { g: "ab"[rowIndex % 2] };
      },
      semanticKey: (rowIndex) => rowIndex,
    });
    expect([...index]).toEqual([
      ["color:0", [0, 2]],
      ["color:1", [1, 3]],
    ]);
    expect(rowReads).toBe(4);
  });

  it("keeps the order of the aesthetics when a legend shows two fields", () => {
    const rows = [
      { f: "other", s: "x" },
      { f: "x", s: "other" },
    ];
    const index = buildLegendEntryKeyIndex({
      legends: fromAny([
        {
          type: "discrete",
          scale: "fill",
          aesthetics: ["fill", "shape"],
          entries: ["x", "other"].map((value) => ({ value, label: value })),
        },
      ]),
      candidates: () => [{ layerIndex: 0, lineage: 0, rowIndex: null }],
      layerFields: () => [
        { channel: "fill", field: "f" },
        { channel: "shape", field: "s" },
      ],
      lineageKeys: () => [0, 1],
      row: (rowIndex) => rows[rowIndex]!,
      semanticKey: (rowIndex) => rowIndex,
    });
    expect([...index]).toEqual([
      ["fill:0", [1, 0]],
      ["fill:1", [0, 1]],
    ]);
  });
});
