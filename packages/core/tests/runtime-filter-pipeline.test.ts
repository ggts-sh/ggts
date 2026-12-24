import { describe, expect, spyOn, test } from "bun:test";

import * as rowFilters from "../src/pipeline/prepare-panels-row-filters.ts";
import { runPipeline } from "../src/pipeline.ts";

const size = { width: 480, height: 320 };
const rows = [
  { id: "a", group: "west", x: 1, y: 2 },
  { id: "b", group: "east", x: 2, y: 4 },
  { id: "c", group: "west", x: 3, y: 6 },
] as const;

const spec = {
  data: { values: rows },
  aes: { x: "x", y: "y", color: "group" },
  layers: [{ geom: "point" as const }],
};

describe("runPipeline runtime row filters", () => {
  test("filters before facets, stats, scales, candidates, and rendering", () => {
    const model = runPipeline(
      { ...spec, facet: { wrap: { field: "group" } } },
      {
        ...size,
        rowFilters: [{ scale: "color", field: "group", mode: "exclude", values: ["east"] }],
      },
    );

    expect(model.scene.panels).toHaveLength(1);
    expect(model.scene.panels[0]?.strip).toBe("west");
    expect(model.candidates.size).toBe(2);
  });

  test("preserves original source row indexes and row lookup", () => {
    const model = runPipeline(spec, {
      ...size,
      rowFilters: [{ scale: "color", field: "group", mode: "exclude", values: ["west"] }],
    });
    const candidate = model.candidates.candidate(0);

    expect(candidate?.rowIndex).toBe(1);
    expect(model.row(candidate?.rowIndex ?? -1)?.id).toBe("b");
    expect(model.lineage.keys(candidate?.lineage ?? -1)).toEqual([1]);
  });

  test("reads candidate logical values through source rows after filtering", () => {
    const model = runPipeline(spec, {
      ...size,
      rowFilters: [{ scale: "color", field: "group", mode: "exclude", values: ["west"] }],
    });
    const candidate = model.candidates.candidate(0);

    // Row "b" is source row 1; its values must come from the source table,
    // not from index 1 of the compacted filtered table (which has one row).
    expect(candidate?.xValue).toBe(2);
    expect(candidate?.yValue).toBe(4);
  });

  test("reconstructs aggregate lineages from source rows after filtering", () => {
    const model = runPipeline(
      {
        data: { values: rows },
        // fill maps the filtered field so the legend-scale gate applies the clause.
        aes: { x: "group", fill: "group" },
        layers: [{ geom: "bar" as const }],
      },
      {
        ...size,
        rowFilters: [{ scale: "fill", field: "group", mode: "exclude", values: ["west"] }],
      },
    );
    const candidate = model.candidates.candidate(0);

    expect(model.candidates.size).toBe(1);
    expect(model.lineage.keys(candidate?.lineage ?? -1)).toEqual([1]);
  });

  test("keeps the complete categorical legend and color assignments stable", () => {
    const initial = runPipeline(spec, size);
    const before = initial.scene.legends[0];
    expect(before?.type).toBe("discrete");

    const filtered = runPipeline(spec, {
      ...size,
      prevScales: initial.scales.state,
      rowFilters: [{ scale: "color", field: "group", mode: "exclude", values: ["east"] }],
    });
    const during = filtered.scene.legends[0];
    expect(during?.type).toBe("discrete");
    if (before?.type !== "discrete" || during?.type !== "discrete") return;

    expect(during.entries.map((entry) => entry.value)).toEqual(
      before.entries.map((entry) => entry.value),
    );
    expect(during.entries.map((entry) => entry.color)).toEqual(
      before.entries.map((entry) => entry.color),
    );
  });

  test("keeps manual colors in source order when the domain is inferred", () => {
    const model = runPipeline(
      { ...spec, scales: { color: { type: "manual", range: ["#ef4444", "#3b82f6"] } } },
      {
        ...size,
        rowFilters: [{ scale: "color", field: "group", mode: "exclude", values: ["west"] }],
      },
    );
    const legend = model.scene.legends[0];
    if (legend?.type !== "discrete") throw new Error("expected a manual color legend");
    expect(legend.entries.map(({ value, color }) => [value, color])).toEqual([
      ["west", "#ef4444"],
      ["east", "#3b82f6"],
    ]);
    expect(model.candidates.size).toBe(1);
  });

  test("applies equally to named runtime datasets", () => {
    const model = runPipeline(
      {
        data: { name: "points" },
        aes: { x: "x", y: "y", color: "group" },
        layers: [{ geom: "point" }],
      },
      {
        ...size,
        data: { points: rows },
        rowFilters: [{ scale: "color", field: "group", mode: "include", values: ["east"] }],
      },
    );

    expect(model.candidates.size).toBe(1);
    expect(model.row(model.candidates.candidate(0)?.rowIndex ?? -1)?.id).toBe("b");
  });

  test("scans a large shared source once for equivalent filters", () => {
    let reads = 0;
    const values = ["east"];
    Object.defineProperty(values, "0", {
      get() {
        reads++;
        return "east";
      },
    });
    const count = 100_000;
    let sourceReads = 0;
    const group = new Proxy(
      Array.from({ length: count }, (_, index) => (index % 2 === 0 ? "west" : "east")),
      {
        get(target, key, receiver) {
          if (typeof key === "string" && /^(0|[1-9]\d*)$/.test(key)) sourceReads++;
          return Reflect.get(target, key, receiver) as unknown;
        },
      },
    );
    const model = runPipeline(
      {
        data: {
          columns: {
            x: Array.from({ length: count }, (_, index) => index),
            y: Array.from({ length: count }, (_, index) => index),
            group,
          },
        },
        aes: { x: "x", y: "y", color: "group" },
        layers: Array.from({ length: 4 }, () => ({ geom: "point" as const })),
      },
      {
        ...size,
        rowFilters: [{ scale: "color", field: "group", mode: "exclude", values }],
      },
    );

    expect(reads).toBe(1);
    // The layers share one filtered table. One table for each layer reads 0.95M values.
    expect(sourceReads).toBeLessThan(700_000);
    expect(model.candidates.size).toBe(200_000);
  });

  test("applies each filter once when the layers alternate between two", () => {
    const apply = spyOn(rowFilters, "applyRuntimeRowFilters");
    const layers = Array.from({ length: 6 }, (_, index) => ({
      geom: "point" as const,
      aes: index % 2 === 0 ? { color: "group" } : { fill: "id" },
    }));
    try {
      const model = runPipeline(
        { data: { values: rows }, aes: { x: "x", y: "y" }, layers },
        {
          ...size,
          rowFilters: [
            { scale: "color", field: "group", mode: "exclude", values: ["west"] },
            { scale: "fill", field: "id", mode: "exclude", values: ["a"] },
          ],
        },
      );
      expect(model.candidates.size).toBe(3 * 1 + 3 * 2);
      // The third filter is the one of the plot table.
      const clauses = apply.mock.calls.map(([, applied]) => applied!.map(({ scale }) => scale));
      expect(clauses).toEqual([["color"], ["fill"], ["color", "fill"]]);
    } finally {
      apply.mockRestore();
    }
  });

  test("invalidates kept rows when a later dataset binding mutates the source", () => {
    const group = ["keep", "keep"];
    const model = runPipeline(
      {
        data: { columns: { x: [0, 1], y: [0, 1], group } },
        aes: { x: "x", y: "y", color: "group" },
        layers: [
          { geom: "point" },
          { geom: "point", data: { name: "other" }, aes: { color: "otherGroup" } },
          { geom: "point" },
        ],
      },
      {
        ...size,
        data: {
          get other() {
            group[0] = "drop";
            return {
              columns: { x: [10], y: [10], group: ["keep"], otherGroup: ["other"] },
            };
          },
        },
        rowFilters: [{ scale: "color", field: "group", mode: "exclude", values: ["drop"] }],
      },
    );
    const facts = Array.from({ length: model.candidates.size }, (_, id) =>
      model.candidates.candidate(id),
    ).filter((candidate) => candidate !== null);

    expect(facts.map((candidate) => [candidate.layerIndex, candidate.xValue])).toEqual([
      [0, 0],
      [0, 1],
      [1, 10],
      [2, 1],
    ]);
  });

  test("keeps different applicable clauses isolated on a shared source", () => {
    const model = runPipeline(
      {
        data: {
          values: [
            { x: 1, y: 1, group: "west", kind: "good" },
            { x: 2, y: 2, group: "east", kind: "bad" },
            { x: 3, y: 3, group: "east", kind: "good" },
            { x: 4, y: 4, group: "west", kind: "bad" },
          ],
        },
        aes: { x: "x", y: "y" },
        layers: [
          { geom: "point", aes: { color: "group" } },
          { geom: "point", aes: { fill: "kind" } },
        ],
      },
      {
        ...size,
        rowFilters: [
          { scale: "color", field: "group", mode: "exclude", values: ["west"] },
          { scale: "fill", field: "kind", mode: "exclude", values: ["bad"] },
        ],
      },
    );
    const facts = Array.from({ length: model.candidates.size }, (_, id) =>
      model.candidates.candidate(id),
    ).filter((candidate) => candidate !== null);

    expect(
      facts.filter((candidate) => candidate.layerIndex === 0).map((candidate) => candidate.xValue),
    ).toEqual([2, 3]);
    expect(
      facts.filter((candidate) => candidate.layerIndex === 1).map((candidate) => candidate.xValue),
    ).toEqual([1, 3]);
  });

  test("keeps a recoverable legend when filters remove every row", () => {
    const model = runPipeline(spec, {
      ...size,
      rowFilters: [
        {
          scale: "color",
          field: "group",
          mode: "exclude",
          values: ["west", "east"],
        },
      ],
    });
    const legend = model.scene.legends[0];

    expect(model.candidates.size).toBe(0);
    expect(model.warnings.some((warning) => warning.code === "empty-data")).toBe(true);
    expect(legend?.type).toBe("discrete");
    if (legend?.type === "discrete") {
      expect(legend.entries.map((entry) => entry.value)).toEqual(["west", "east"]);
      // The recovery legend keeps its field heading even though no frame
      // carries the binding: users need the title to know what to restore.
      expect(legend.title).toBe("group");
    }
  });

  test("filters before count stats, positional scale training, and axis layout", () => {
    const countSpec = {
      data: { values: rows },
      aes: { x: "group", fill: "group" },
      layers: [{ geom: "bar" as const }],
    };
    const initial = runPipeline(countSpec, size);
    const filtered = runPipeline(countSpec, {
      ...size,
      rowFilters: [{ scale: "fill", field: "group", mode: "exclude", values: ["west"] }],
    });

    expect(initial.scales.x.type).toBe("band");
    expect(filtered.scales.x.type).toBe("band");
    if (initial.scales.x.type === "band" && filtered.scales.x.type === "band") {
      expect(initial.scales.x.domain).toEqual(["west", "east"]);
      expect(filtered.scales.x.domain).toEqual(["east"]);
    }
    expect(initial.scales.y.type).toBe("linear");
    expect(filtered.scales.y.type).toBe("linear");
    if (initial.scales.y.type !== "band" && filtered.scales.y.type !== "band")
      expect(filtered.scales.y.domain[1]).toBeLessThan(initial.scales.y.domain[1]);
    expect(filtered.scene.panels[0]?.axisX?.map((tick) => tick.label)).toEqual(["east"]);
  });
});
