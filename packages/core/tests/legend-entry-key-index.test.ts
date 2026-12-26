import { describe, expect, it } from "bun:test";

import {
  buildLegendEntryKeyIndex,
  buildLegendEntryKeyIndexForPlot,
  type LegendKeyIndexAdapter,
} from "../src/legend-entry-key-index.js";
import type { SceneDiscreteLegend, SceneLegend, SceneRampLegend } from "../src/scene.js";
import type { CellValue } from "../src/table.js";

const discreteFill: SceneDiscreteLegend = {
  type: "discrete",
  scale: "fill",
  title: "Channel",
  x: 10,
  y: 12,
  width: 124,
  height: 72,
  swatchSize: 12,
  entries: [
    { value: "web", label: "Web", color: "#123456", y: 18 },
    { value: "store", label: "Store", color: "#654321", y: 42 },
  ],
};

const ramp: SceneRampLegend = {
  type: "ramp",
  scale: "color",
  title: "Score",
  x: 10,
  y: 12,
  width: 80,
  height: 120,
  rampWidth: 12,
  rampHeight: 80,
  stops: [
    [0, "#000"],
    [1, "#fff"],
  ],
  ticks: [{ y: 0, label: "10" }],
};

function makeAdapter(partial: {
  legends?: readonly SceneLegend[];
  candidates?: readonly { layerIndex: number; lineage: number; rowIndex: number | null }[];
  fields?: Record<number, readonly { channel: string; field: string; source?: "stat" }[]>;
  scaledConstants?: Record<number, Record<string, CellValue>>;
  lineages?: Record<number, readonly number[]>;
  rows?: Record<number, Record<string, CellValue> | null>;
  keys?: Record<number, PropertyKey | null | undefined>;
}): LegendKeyIndexAdapter {
  const candidates = partial.candidates ?? [];
  const fields = partial.fields ?? {};
  const scaledConstants = partial.scaledConstants ?? {};
  const lineages = partial.lineages ?? {};
  const rows = partial.rows ?? {};
  const keys = partial.keys ?? {};
  return {
    legends: partial.legends ?? [discreteFill],
    candidates: () => candidates,
    layerFields: (layerIndex) => fields[layerIndex],
    layerScaledConstant: (layerIndex, channel) => scaledConstants[layerIndex]?.[channel],
    lineageKeys: (lineageId) => lineages[lineageId] ?? [],
    row: (rowIndex) => rows[rowIndex] ?? null,
    semanticKey: (rowIndex) => keys[rowIndex],
  };
}

describe("buildLegendEntryKeyIndex", () => {
  it("pre-seeds empty buckets for discrete entries and ignores ramps", () => {
    const index = buildLegendEntryKeyIndex(
      makeAdapter({ legends: [discreteFill, ramp], candidates: [] }),
    );
    expect(index.size).toBe(2);
    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual([]);
    expect(index.keysFor({ scale: "fill", entryIndex: 1 })).toEqual([]);
    expect(index.keysFor({ scale: "color", entryIndex: 0 })).toEqual([]);
  });

  it("indexes every aesthetic represented by a merged guide", () => {
    const merged: SceneDiscreteLegend = { ...discreteFill, aesthetics: ["fill", "shape"] };
    const index = buildLegendEntryKeyIndex(
      makeAdapter({
        legends: [merged],
        candidates: [{ layerIndex: 0, lineage: 1, rowIndex: null }],
        fields: {
          0: [
            { channel: "fill", field: "fillGroup" },
            { channel: "shape", field: "shapeGroup" },
          ],
        },
        lineages: { 1: [0, 1] },
        rows: {
          0: { fillGroup: "web", shapeGroup: "web" },
          1: { fillGroup: "other", shapeGroup: "web" },
        },
        keys: { 0: "both", 1: "shape-only" },
      }),
    );
    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual(["both", "shape-only"]);
  });

  it("matches Date, NaN, and -0/0 to the first entry and isolates scales", () => {
    const dateLegend: SceneDiscreteLegend = {
      type: "discrete",
      scale: "color",
      title: "When",
      x: 0,
      y: 0,
      width: 40,
      height: 40,
      swatchSize: 12,
      entries: [
        { value: new Date("2020-01-01T00:00:00.000Z"), label: "d", color: "#0", y: 0 },
        { value: Number.NaN, label: "nan", color: "#1", y: 12 },
        { value: 0, label: "pos", color: "#2", y: 24 },
        { value: -0, label: "neg", color: "#3", y: 36 },
      ],
    };
    const index = buildLegendEntryKeyIndex(
      makeAdapter({
        legends: [discreteFill, dateLegend],
        candidates: [
          { layerIndex: 0, lineage: 1, rowIndex: null },
          { layerIndex: 1, lineage: 2, rowIndex: null },
        ],
        fields: {
          0: [{ channel: "fill", field: "channel" }],
          1: [{ channel: "color", field: "when" }],
        },
        lineages: { 1: [0], 2: [10, 11, 12, 13] },
        rows: {
          0: { channel: "store" },
          10: { when: new Date("2020-01-01T00:00:00.000Z") },
          11: { when: Number.NaN },
          12: { when: -0 },
          13: { when: 0 },
        },
        keys: { 0: "fill-store", 10: "date-k", 11: "nan-k", 12: "neg-k", 13: "pos-k" },
      }),
    );
    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual([]);
    expect(index.keysFor({ scale: "fill", entryIndex: 1 })).toEqual(["fill-store"]);
    expect(index.keysFor({ scale: "color", entryIndex: 0 })).toEqual(["date-k"]);
    expect(index.keysFor({ scale: "color", entryIndex: 1 })).toEqual(["nan-k"]);
    expect(index.keysFor({ scale: "color", entryIndex: 2 })).toEqual(["neg-k", "pos-k"]);
    expect(index.keysFor({ scale: "color", entryIndex: 3 })).toEqual([]);
  });

  it("supports candidate rowIndex appends, Symbol keys, and scaled constants", () => {
    const sym = Symbol("row-a");
    const index = buildLegendEntryKeyIndex(
      makeAdapter({
        candidates: [
          { layerIndex: 0, lineage: 1, rowIndex: 5 },
          { layerIndex: 1, lineage: 2, rowIndex: null },
        ],
        fields: { 0: [{ channel: "fill", field: "channel" }] },
        scaledConstants: { 1: { fill: "store" } },
        lineages: { 1: [0], 2: [1] },
        rows: { 0: { channel: "web" }, 5: { channel: "web" }, 1: {} },
        keys: { 0: sym, 5: "appended", 1: "const-k" },
      }),
    );
    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual([sym, "appended"]);
    expect(index.keysFor({ scale: "fill", entryIndex: 1 })).toEqual(["const-k"]);
  });

  it("calls layerFields once per layer and lineageKeys once per shared lineage", () => {
    let layerFieldsCalls = 0;
    let lineageKeysCalls = 0;
    let rowCalls = 0;
    const sharedRows = Array.from({ length: 20 }, (_, i) => i);
    const index = buildLegendEntryKeyIndex({
      legends: [discreteFill],
      candidates: () =>
        Array.from({ length: 8 }, () => ({ layerIndex: 0, lineage: 7, rowIndex: null })),
      layerFields: () => {
        layerFieldsCalls += 1;
        return [{ channel: "fill", field: "channel" }];
      },
      lineageKeys: (lineageId) => {
        lineageKeysCalls += 1;
        return lineageId === 7 ? sharedRows : [];
      },
      row: (rowIndex) => {
        rowCalls += 1;
        return { channel: rowIndex % 2 === 0 ? "web" : "store" };
      },
      semanticKey: (rowIndex) => `k${rowIndex}`,
    });
    expect(layerFieldsCalls).toBe(1);
    expect(lineageKeysCalls).toBe(1);
    expect(rowCalls).toBe(20);
    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toHaveLength(10);
    expect(index.keysFor({ scale: "fill", entryIndex: 1 })).toHaveLength(10);
  });

  it("returns empty index for null plot models and forwards scaled constants", () => {
    expect(buildLegendEntryKeyIndexForPlot({ model: null, semanticKey: () => "k" }).size).toBe(0);

    const candidates = [{ layerIndex: 0, lineage: 0, rowIndex: 0 }];
    const index = buildLegendEntryKeyIndexForPlot({
      model: {
        scene: { legends: [discreteFill] },
        candidates: { size: 1, candidate: (id) => candidates[id] ?? null },
        layerFields: [[]],
        layerScaledConstants: [{ fill: "web" }],
        lineage: { keys: () => [0] },
        row: () => ({ id: "row-0" }),
      },
      semanticKey: () => "k-const",
    });
    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual(["k-const"]);
  });
});
