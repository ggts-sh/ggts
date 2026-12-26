import { describe, expect, it } from "bun:test";

import { buildLegendEntryKeyIndex } from "../src/legend-entry-key-index.ts";
import type { SceneDiscreteLegend } from "../src/scene.ts";

function discreteLegend(
  scale: "color" | "shape" | "fill",
  values: readonly string[],
  aesthetics?: readonly ("color" | "shape" | "fill")[],
): SceneDiscreteLegend {
  return {
    type: "discrete",
    scale,
    ...(aesthetics !== undefined && { aesthetics }),
    title: scale,
    x: 0,
    y: 0,
    width: 60,
    height: 48,
    swatchSize: 10,
    entries: values.map((value, index) => ({ value, label: value, color: "#000", y: index * 24 })),
  };
}

describe("buildLegendEntryKeyIndex row reads", () => {
  it("reads each source row once when the lineages of a layer overlap", () => {
    const rowCount = 40;
    let rowReads = 0;
    let keyReads = 0;
    const index = buildLegendEntryKeyIndex({
      legends: [discreteLegend("color", ["a", "b"])],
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
    expect(index.keysFor({ scale: "color", entryIndex: 0 })).toEqual(
      rows.filter((row) => row % 2 === 0),
    );
    expect(index.keysFor({ scale: "color", entryIndex: 1 })).toEqual(
      rows.filter((row) => row % 2 === 1),
    );
    expect({ rowReads, keyReads }).toEqual({ rowReads: rowCount, keyReads: rowCount });
  });

  it("resolves the key of a row once for all legends of a layer", () => {
    const rows = Array.from({ length: 30 }, (_, row) => ({
      g: "ab"[row % 2]!,
      h: "cd"[(row % 3) % 2]!,
    }));
    let keyReads = 0;
    const index = buildLegendEntryKeyIndex({
      legends: [discreteLegend("color", ["a", "b"]), discreteLegend("shape", ["c", "d"])],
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
    expect(index.keysFor({ scale: "color", entryIndex: 0 })).toEqual(rowsWith("g", "a"));
    expect(index.keysFor({ scale: "color", entryIndex: 1 })).toEqual(rowsWith("g", "b"));
    expect(index.keysFor({ scale: "shape", entryIndex: 0 })).toEqual(rowsWith("h", "c"));
    expect(index.keysFor({ scale: "shape", entryIndex: 1 })).toEqual(rowsWith("h", "d"));
    expect(keyReads).toBe(rows.length);
  });

  it("reads the field of a row once when a legend shows it with two aesthetics", () => {
    let rowReads = 0;
    const index = buildLegendEntryKeyIndex({
      legends: [discreteLegend("color", ["a", "b"], ["color", "shape"])],
      candidates: () => [0, 1, 2, 3].map((id) => ({ layerIndex: 0, lineage: id, rowIndex: id })),
      layerFields: () => [
        { channel: "color", field: "g" },
        { channel: "shape", field: "g" },
      ],
      lineageKeys: (lineage) => [lineage],
      row: (rowIndex) => {
        rowReads++;
        return { g: "ab"[rowIndex % 2]! };
      },
      semanticKey: (rowIndex) => rowIndex,
    });
    expect(index.keysFor({ scale: "color", entryIndex: 0 })).toEqual([0, 2]);
    expect(index.keysFor({ scale: "color", entryIndex: 1 })).toEqual([1, 3]);
    expect(rowReads).toBe(4);
  });

  it("keeps the order of the aesthetics when a legend shows two fields", () => {
    const rows = [
      { f: "other", s: "x" },
      { f: "x", s: "other" },
    ];
    const index = buildLegendEntryKeyIndex({
      legends: [discreteLegend("fill", ["x", "other"], ["fill", "shape"])],
      candidates: () => [{ layerIndex: 0, lineage: 0, rowIndex: null }],
      layerFields: () => [
        { channel: "fill", field: "f" },
        { channel: "shape", field: "s" },
      ],
      lineageKeys: () => [0, 1],
      row: (rowIndex) => rows[rowIndex]!,
      semanticKey: (rowIndex) => rowIndex,
    });
    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual([1, 0]);
    expect(index.keysFor({ scale: "fill", entryIndex: 1 })).toEqual([0, 1]);
  });
});
