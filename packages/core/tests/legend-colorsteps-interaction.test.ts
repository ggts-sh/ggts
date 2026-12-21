import { describe, expect, test } from "bun:test";

import { buildInteractiveLegendEntries } from "../src/legend-focus.ts";
import { buildLegendEntryKeyIndex } from "../src/legend-entry-key-index.ts";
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

    expect(index.get("fill:0")).toEqual(["row-2", "row-3", "row-4"]);
    expect(index.get("fill:1")).toEqual(["row-0", "row-1"]);
    expect([...index.values()].flat()).not.toContain("row-5");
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
});
