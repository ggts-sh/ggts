import { describe, expect, test } from "bun:test";
import { normalize } from "@ggts-sh/spec";

import { buildBin2dFrame } from "../../src/pipeline/frame-stats-bin-2d.ts";
import { deriveLayerGroups } from "../../src/pipeline/frame-helpers.ts";
import { preparePanels } from "../../src/pipeline/prepare-panels.ts";
import { runPipeline } from "../../src/pipeline.ts";

const size = { width: 200, height: 100 };
const values = [
  { x: 0.25, y: 0.25 },
  { x: 1.75, y: 0.25 },
  { x: 1.75, y: 0.25 },
  { x: 1.75, y: 1.75 },
  { x: 1.75, y: 1.75 },
  { x: 1.75, y: 1.75 },
];
const spec = {
  data: { values },
  aes: { x: { field: "x" }, y: { field: "y" } },
  layers: [{ geom: "bin_2d" as const, params: { bins: 2 } }],
  scales: { fill: { type: "binned" as const } },
};

function candidateFills(model: ReturnType<typeof runPipeline>): (number | null | undefined)[] {
  return Array.from(
    { length: model.candidates.size },
    (_, id) => model.candidates.candidate(id)?.fillValue,
  ).filter((value): value is number => typeof value === "number");
}

describe("geom_bin_2d post-stat filtering", () => {
  test("CandidateFacts exposes post-stat fill count with source-row lineage keys", () => {
    const model = runPipeline(spec, size);
    const candidates = Array.from({ length: model.candidates.size }, (_, id) =>
      model.candidates.candidate(id),
    );

    expect(candidates.map((candidate) => candidate?.fillValue)).toEqual([1, 2, 3]);
    for (const candidate of candidates) {
      expect(candidate?.rowIndex).toBeNull();
      expect([...model.lineage.keys(candidate?.lineage ?? -1)].toSorted((a, b) => a - b)).toEqual([
        0, 1, 2, 3, 4, 5,
      ]);
    }
  });

  test("filters computed rows by stat clauses and keeps empty results valid", () => {
    const prepared = preparePanels(normalize(spec), size, [], []);
    const binding = prepared.bindings[0]!;
    const table = prepared.layerContexts[0]!.filteredTable;
    const groups = deriveLayerGroups(binding, table);
    const exclude = buildBin2dFrame(binding, table, groups, {
      warnings: [],
      advisories: [],
      rowFilters: [{ scale: "fill", field: "count", source: "stat", mode: "exclude", values: [2] }],
    });
    expect(exclude.n).toBe(2);
    expect(exclude.groups).toEqual([0, 0]);
    expect(exclude.fillValues).toEqual([1, 3]);

    const empty = buildBin2dFrame(binding, table, groups, {
      warnings: [],
      advisories: [],
      rowFilters: [
        { scale: "fill", field: "count", source: "stat", mode: "include", values: [99] },
      ],
    });
    expect(empty.n).toBe(0);
    expect(empty.groups).toEqual([]);
    expect(empty.fillValues).toEqual([]);
    expect(empty.xNumeric?.length).toBe(0);
  });

  test("bin include/exclude clauses filter candidates without changing the binned legend catalog", () => {
    const initial = runPipeline(spec, size);
    const legend = initial.scene.legends[0];
    if (legend?.type !== "steps") throw new Error("expected a binned steps legend");
    const before = JSON.stringify(initial.scene.legends);

    const excluded = runPipeline(spec, {
      ...size,
      prevScales: initial.scales.state,
      rowFilters: [{ scale: "fill", field: "count", source: "stat", mode: "exclude", values: [2] }],
    });
    expect(excluded.candidates.size).toBe(2);
    expect(candidateFills(excluded).toSorted((a, b) => a - b)).toEqual([1, 3]);
    expect(JSON.stringify(excluded.scene.legends)).toBe(before);

    const middleBin = legend.entries[2]!;
    const excludedBin = runPipeline(spec, {
      ...size,
      prevScales: initial.scales.state,
      rowFilters: [
        {
          scale: "fill",
          field: "count",
          source: "stat",
          values: [],
          bins: [
            {
              lower: middleBin.lower,
              upper: middleBin.upper,
              upperInclusive: middleBin.upperInclusive,
            },
          ],
          mode: "exclude",
        },
      ],
    });
    expect(excludedBin.candidates.size).toBe(2);
    expect(candidateFills(excludedBin).toSorted((a, b) => a - b)).toEqual([1, 3]);
    expect(JSON.stringify(excludedBin.scene.legends)).toBe(before);

    const extremeBins = [legend.entries[0]!, legend.entries[4]!].map((entry) => ({
      lower: entry.lower,
      upper: entry.upper,
      upperInclusive: entry.upperInclusive,
    }));
    const includedBins = runPipeline(spec, {
      ...size,
      prevScales: initial.scales.state,
      rowFilters: [
        {
          scale: "fill",
          field: "count",
          source: "stat",
          values: [],
          bins: extremeBins,
          mode: "include",
        },
      ],
    });
    expect(includedBins.candidates.size).toBe(2);
    expect(candidateFills(includedBins).toSorted((a, b) => a - b)).toEqual([1, 3]);
    expect(JSON.stringify(includedBins.scene.legends)).toBe(before);

    const binFor = (value: number) => {
      const entry = legend.entries.find(
        (candidate) =>
          candidate.lower !== undefined &&
          candidate.upper !== undefined &&
          candidate.lower <= value &&
          (value < candidate.upper ||
            (value === candidate.upper && candidate.upperInclusive === true)),
      );
      if (
        entry?.lower === undefined ||
        entry.upper === undefined ||
        entry.upperInclusive === undefined
      )
        throw new Error(`missing bin for ${value}`);
      return {
        lower: entry.lower,
        upper: entry.upper,
        upperInclusive: entry.upperInclusive,
      };
    };
    const excludedMaximum = runPipeline(spec, {
      ...size,
      prevScales: initial.scales.state,
      rowFilters: [
        {
          scale: "fill",
          field: "count",
          source: "stat",
          values: [],
          bins: [binFor(3)],
          mode: "exclude",
        },
      ],
    });
    expect(candidateFills(excludedMaximum).toSorted((a, b) => a - b)).toEqual([1, 2]);
    expect(JSON.stringify(excludedMaximum.scene.legends)).toBe(before);

    const includedMinimum = runPipeline(spec, {
      ...size,
      prevScales: initial.scales.state,
      rowFilters: [
        {
          scale: "fill",
          field: "count",
          source: "stat",
          values: [],
          bins: [binFor(1)],
          mode: "include",
        },
      ],
    });
    expect(candidateFills(includedMinimum)).toEqual([1]);
    expect(JSON.stringify(includedMinimum.scene.legends)).toBe(before);
  });
});
