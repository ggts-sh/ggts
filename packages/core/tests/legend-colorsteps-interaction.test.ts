import { describe, expect, test } from "bun:test";

import { aes, gg } from "@ggts-sh/spec";

import { buildInteractiveLegendEntries } from "../src/legend-focus.ts";
import { isInteractiveStepsLegendEntry } from "../src/scene-legend-steps.ts";
import {
  buildLegendEntryKeyIndex,
  buildLegendEntryKeyIndexForPlot,
} from "../src/legend-entry-key-index.ts";
import type { RenderModel } from "../src/index.ts";
import { runPipeline } from "../src/pipeline.ts";
import {
  compileRuntimeRowIndexFilter,
  type RuntimeRowFilterClause,
} from "../src/runtime-filter.ts";
import type { SceneLegend } from "../src/scene.ts";
import type { CellValue } from "../src/table.ts";

const steps = {
  type: "steps",
  scale: "fill",
  title: "Score",
  x: 0,
  y: 0,
  width: 100,
  height: 72,
  direction: "vertical",
  stepWidth: 12,
  stepHeight: 24,
  entries: [
    {
      value: 10,
      lower: 10,
      upper: 20,
      upperInclusive: true,
      label: "10–20",
      color: "#111",
      y: 0,
    },
    {
      value: 0,
      lower: 0,
      upper: 10,
      upperInclusive: false,
      label: "0–10",
      color: "#eee",
      y: 24,
    },
  ],
} satisfies SceneLegend;

const ramp = {
  type: "ramp",
  scale: "fill",
  title: "Score",
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  stops: [[0, "#fff"]],
  ticks: [],
  rampWidth: 12,
  rampHeight: 80,
} as unknown as SceneLegend;

describe("colorsteps legend interaction", () => {
  test("publishes stepped bins as interactive entries while ramps stay static", () => {
    const entries = buildInteractiveLegendEntries([steps, ramp]);

    expect(entries.map((entry) => entry.identity)).toEqual([
      { scale: "fill", entryIndex: 0 },
      { scale: "fill", entryIndex: 1 },
    ]);
    expect(entries[0]?.entry.value).toBe(10);
  });

  test("indexes rows by bin containment in display order at inclusive boundaries", () => {
    const rows = [
      { score: 0 },
      { score: 9.999 },
      { score: 10 },
      { score: 19.999 },
      { score: 20 },
      { score: 20.001 },
    ];
    const index = buildLegendEntryKeyIndex({
      legends: [steps],
      candidates: () => rows.map((_, rowIndex) => ({ layerIndex: 0, lineage: rowIndex, rowIndex })),
      layerFields: () => [{ channel: "fill", field: "score" }],
      lineageKeys: (lineage) => [lineage],
      row: (rowIndex) => rows[rowIndex] ?? null,
      semanticKey: (rowIndex) => `row-${rowIndex}`,
    });

    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual(["row-2", "row-3", "row-4"]);
    expect(index.keysFor({ scale: "fill", entryIndex: 1 })).toEqual(["row-0", "row-1"]);
    expect([
      ...index.keysFor({ scale: "fill", entryIndex: 0 }),
      ...index.keysFor({ scale: "fill", entryIndex: 1 }),
    ]).not.toContain("row-5");
  });

  test("filters bin ranges instead of comparing raw values to bin labels", () => {
    const rows = [{ score: 0 }, { score: 10 }, { score: 20 }, { score: null }];
    const clause: RuntimeRowFilterClause = {
      scale: "fill",
      field: "score",
      values: [],
      mode: "exclude",
      bins: [{ lower: 10, upper: 20, upperInclusive: true }],
    };
    const filter = compileRuntimeRowIndexFilter([clause], () => rows.map((row) => row.score));

    expect(rows.filter((_, index) => filter(index))).toEqual([{ score: 0 }, { score: null }]);
  });

  test("include filters retain only rows in the selected bins", () => {
    const values: CellValue[] = [0, 10, 20, null];
    const clause: RuntimeRowFilterClause = {
      scale: "fill",
      field: "score",
      values: [],
      mode: "include",
      bins: [{ lower: 0, upper: 10, upperInclusive: false }],
    };
    const filter = compileRuntimeRowIndexFilter([clause], () => values);

    expect(values.filter((_, index) => filter(index))).toEqual([0]);
  });

  test("keeps discrete clauses exact when a binned scale config is present", () => {
    const values: CellValue[] = ["1", 1, Number.NaN, "01"];
    const filter = compileRuntimeRowIndexFilter(
      [{ scale: "fill", field: "score", values: [1, Number.NaN], mode: "exclude" }],
      () => values,
      { fill: { type: "binned" } },
    );

    expect(values.filter((_, index) => filter(index))).toEqual(["1", "01"]);
  });
});

const binnedSize = { width: 360, height: 240 };

function binnedRows(scores: readonly unknown[]) {
  return scores.map((score, index) => ({
    id: String.fromCodePoint(97 + index),
    x: index + 1,
    y: index + 1,
    score,
  }));
}

function colorstepBins(model: RenderModel) {
  const plan = model.guidePlans.find((candidate) => candidate.type === "colorsteps");
  if (plan?.type !== "colorsteps") throw new Error("expected colorsteps plan");
  return plan.steps.map(({ lower, upper, upperInclusive }) => ({ lower, upper, upperInclusive }));
}

function candidateIds(model: RenderModel): string[] {
  const ids: string[] = [];
  for (let id = 0; id < model.candidates.size; id++) {
    const candidate = model.candidates.candidate(id);
    if (candidate === null) continue;
    const row = candidate.rowIndex === null ? null : model.row(candidate.rowIndex);
    if (row?.id !== undefined) ids.push(String(row.id));
  }
  return ids;
}

describe("binned colorsteps automatic bins and scale semantics", () => {
  test("retains automatic bins under include-one, exclude-all, and empty results", () => {
    const spec = gg(binnedRows([0, 5, 10, 20]), aes({ x: "x", y: "y", fill: "score" }))
      .geomPoint()
      .scaleFillBinned({ range: ["#111111", "#eeeeee"] })
      .spec();
    const initial = runPipeline(spec, binnedSize);
    const bins = colorstepBins(initial);
    expect(bins).toHaveLength(5);

    const included = runPipeline(spec, {
      ...binnedSize,
      rowFilters: [
        {
          scale: "fill",
          field: "score",
          values: [],
          bins: [bins[0]!],
          mode: "include",
        },
      ],
    });
    expect(colorstepBins(included)).toEqual(bins);
    expect(candidateIds(included)).toEqual(["a"]);

    const excluded = runPipeline(spec, {
      ...binnedSize,
      rowFilters: [
        {
          scale: "fill",
          field: "score",
          values: [],
          bins,
          mode: "exclude",
        },
      ],
    });
    expect(colorstepBins(excluded)).toEqual(bins);
    expect(excluded.candidates.size).toBe(0);
  });

  test("keeps explicit breaks with no domain when all mapped rows are filtered out", () => {
    const spec = gg(binnedRows([null, null]), aes({ x: "x", y: "y", fill: "score" }))
      .geomPoint()
      .scaleFillBinned({ breaks: [0, 10, 20], range: ["#111111", "#eeeeee"] })
      .spec();
    const model = runPipeline(spec, {
      ...binnedSize,
      rowFilters: [{ scale: "fill", field: "score", values: [null], mode: "exclude" }],
    });

    expect(colorstepBins(model)).toEqual([
      { lower: 0, upper: 10, upperInclusive: false },
      { lower: 10, upper: 20, upperInclusive: true },
    ]);
  });

  test("uses scale bin semantics for oob squish in focus and runtime filters", () => {
    const spec = gg(binnedRows([-5, 0, 5, 10, 25]), aes({ x: "x", y: "y", fill: "score" }))
      .geomPoint()
      .scaleFillBinned({
        breaks: [0, 10, 20],
        oob: "squish",
        range: ["#111111", "#eeeeee"],
      })
      .spec();
    const model = runPipeline(spec, binnedSize);
    const entries = buildInteractiveLegendEntries(model.scene.legends);
    const low = entries.find((entry) => entry.legend.type === "steps" && entry.entry.lower === 0)!;
    const high = entries.find(
      (entry) => entry.legend.type === "steps" && entry.entry.lower === 10,
    )!;
    const keyIndex = buildLegendEntryKeyIndexForPlot({
      model,
      semanticKey: (rowIndex) => {
        const id = model.row(rowIndex)?.id;
        return typeof id === "string" ? id : null;
      },
    });

    expect(keyIndex.keysFor(low.identity)).toEqual(["a", "b", "c"]);
    expect(keyIndex.keysFor(high.identity)).toEqual(["d", "e"]);

    if (!isInteractiveStepsLegendEntry(low.entry)) throw new Error("expected stepped focus target");
    const filtered = runPipeline(spec, {
      ...binnedSize,
      rowFilters: [
        {
          scale: "fill",
          field: "score",
          values: [],
          bins: [{ lower: 0, upper: 10, upperInclusive: false }],
          mode: "include",
        },
      ],
    });
    expect(candidateIds(filtered)).toEqual(["a", "b", "c"]);
  });

  test("uses custom temporal parsing in focus and runtime filters", () => {
    const spec = gg(
      binnedRows(["05/01/2024", "15/01/2024", "05/02/2024", "15/02/2024", "05/03/2024"]),
      aes({ x: "x", y: "y", fill: "score" }),
    )
      .geomPoint()
      .scaleFillBinned({
        breaks: ["01/01/2024", "01/02/2024", "01/03/2024"],
        parse: "dmy",
        temporalKind: "date",
        range: ["#111111", "#eeeeee"],
      })
      .spec();
    const model = runPipeline(spec, binnedSize);
    const entries = buildInteractiveLegendEntries(model.scene.legends);
    const low = entries.find(
      (entry) => entry.legend.type === "steps" && entry.entry.lower !== undefined,
    )!;
    const high = entries.find(
      (entry) =>
        entry.legend.type === "steps" &&
        entry.entry !== low.entry &&
        entry.entry.lower !== undefined,
    )!;
    const keyIndex = buildLegendEntryKeyIndexForPlot({
      model,
      semanticKey: (rowIndex) => {
        const id = model.row(rowIndex)?.id;
        return typeof id === "string" ? id : null;
      },
    });

    expect(keyIndex.keysFor(low.identity)).toEqual(["a", "b"]);
    expect(keyIndex.keysFor(high.identity)).toEqual(["c", "d"]);

    if (!isInteractiveStepsLegendEntry(low.entry)) throw new Error("expected stepped focus target");
    const filtered = runPipeline(spec, {
      ...binnedSize,
      rowFilters: [
        {
          scale: "fill",
          field: "score",
          values: [],
          bins: [
            {
              lower: low.entry.lower,
              upper: low.entry.upper,
              upperInclusive: low.entry.upperInclusive,
            },
          ],
          mode: "include",
        },
      ],
    });
    expect(candidateIds(filtered)).toEqual(["a", "b"]);
  });

  test("indexes discrete legend values exactly by raw value", () => {
    const discrete: SceneLegend = {
      type: "discrete",
      scale: "fill",
      title: "Score",
      x: 0,
      y: 0,
      width: 100,
      height: 72,
      swatchSize: 12,
      entries: [
        { value: "1", label: "string", color: "#111", y: 0 },
        { value: 1, label: "number", color: "#222", y: 24 },
        { value: Number.NaN, label: "nan", color: "#333", y: 48 },
      ],
    };
    const rows = [{ value: "1" }, { value: 1 }, { value: "01" }, { value: Number.NaN }];
    const index = buildLegendEntryKeyIndex({
      legends: [discrete],
      candidates: () => rows.map((_, rowIndex) => ({ layerIndex: 0, lineage: rowIndex, rowIndex })),
      layerFields: () => [{ channel: "fill", field: "value" }],
      lineageKeys: (lineage) => [lineage],
      row: (rowIndex) => rows[rowIndex] ?? null,
      semanticKey: (rowIndex) => `row-${rowIndex}`,
    });

    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual(["row-0"]);
    expect(index.keysFor({ scale: "fill", entryIndex: 1 })).toEqual(["row-1"]);
    expect(index.keysFor({ scale: "fill", entryIndex: 2 })).toEqual(["row-3"]);
  });

  test("indexes stat fill and style mappings from candidate values across lineage keys", () => {
    let rowCalls = 0;
    let fillReads = 0;
    const stepsLegend: SceneLegend = steps;
    const candidate = {
      layerIndex: 0,
      lineage: 7,
      rowIndex: null,
      get fillValue() {
        fillReads += 1;
        return 15;
      },
    };
    const index = buildLegendEntryKeyIndex({
      legends: [stepsLegend],
      candidates: () => [candidate],
      layerFields: () => [{ channel: "fill", field: "count", source: "stat" }],
      lineageKeys: (lineage) => (lineage === 7 ? [10, 11, 12] : []),
      row: () => {
        rowCalls += 1;
        return { count: 999 };
      },
      semanticKey: (rowIndex) => `k${rowIndex}`,
    });

    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual(["k10", "k11", "k12"]);
    expect(index.keysFor({ scale: "fill", entryIndex: 1 })).toEqual([]);
    expect(rowCalls).toBe(0);
    expect(fillReads).toBe(1);

    const sizeLegend: SceneLegend = {
      type: "discrete",
      scale: "size",
      title: "Size",
      x: 0,
      y: 0,
      width: 100,
      height: 48,
      swatchSize: 12,
      entries: [{ value: 5, label: "five", color: "#111", y: 0 }],
    };
    const sizeIndex = buildLegendEntryKeyIndex({
      legends: [sizeLegend],
      candidates: () => [{ layerIndex: 0, lineage: 8, rowIndex: null, sizeValue: 5 }],
      layerFields: () => [{ channel: "size", field: "count", source: "stat" }],
      lineageKeys: () => [20],
      row: () => {
        rowCalls += 1;
        return { count: 99 };
      },
      semanticKey: (rowIndex) => `s${rowIndex}`,
    });
    expect(sizeIndex.keysFor({ scale: "size", entryIndex: 0 })).toEqual(["s20"]);
    expect(rowCalls).toBe(0);
  });

  test("reads the rows of a shared stat lineage once for each entry", () => {
    const vertex = (fillValue: number, rowIndex: number | null = null) => ({
      layerIndex: 0,
      lineage: 7,
      rowIndex,
      fillValue,
    });
    let keyReads = 0;
    const index = buildLegendEntryKeyIndex({
      legends: [steps],
      candidates: () => [
        ...Array.from({ length: 50 }, () => vertex(15)),
        // Rows that are not in the lineage belong to their own candidate only.
        vertex(15, 90),
        vertex(15, 91),
        vertex(5),
      ],
      layerFields: () => [{ channel: "fill", field: "count", source: "stat" }],
      lineageKeys: () => [10, 11, 12],
      row: () => null,
      semanticKey: (rowIndex) => {
        keyReads++;
        return `k${rowIndex}`;
      },
    });

    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual([
      "k10",
      "k11",
      "k12",
      "k90",
      "k91",
    ]);
    expect(index.keysFor({ scale: "fill", entryIndex: 1 })).toEqual(["k10", "k11", "k12"]);
    expect(keyReads).toBe(3 + 2 + 3);
  });

  test("prefers a non-stat field mapping over a stat mapping for the same channel", () => {
    const candidate = {
      layerIndex: 0,
      lineage: 1,
      rowIndex: 0,
      fillValue: 15,
    };
    const index = buildLegendEntryKeyIndex({
      legends: [steps],
      candidates: () => [candidate],
      layerFields: () => [
        { channel: "fill", field: "stat_fill", source: "stat" },
        { channel: "fill", field: "real_fill" },
      ],
      lineageKeys: () => [0],
      row: () => ({ stat_fill: 15, real_fill: 5 }),
      semanticKey: () => "row",
    });

    expect(index.keysFor({ scale: "fill", entryIndex: 0 })).toEqual([]);
    expect(index.keysFor({ scale: "fill", entryIndex: 1 })).toEqual(["row"]);
  });
});
