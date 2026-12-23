/** A stat layer must not change how the marks of the other layers resolve, or what they cost. */
import { describe, expect, it, spyOn } from "bun:test";

import { runPipeline } from "../src/index.ts";

const rows = Array.from({ length: 200 }, (_, index) => ({
  x: index % 50,
  y: index % 17 === 0 ? null : 5 + Math.sin(index),
  g: `g${index % 3}`,
}));
type Spec = Parameters<typeof runPipeline>[0];
const spec = (layers: Spec["layers"]): Spec => ({
  data: { values: rows },
  aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "g" } },
  layers,
});
const smooth = { geom: "smooth", params: { method: "lm" } } as Spec["layers"][number];

/** Facts of the marks of layer 0. Lineage references are private numbers, so read their rows. */
function firstLayerFacts(layers: Spec["layers"]) {
  const model = runPipeline(spec(layers), { width: 400, height: 300 });
  const facts = Array.from({ length: model.candidates.size }, (_, id) =>
    model.candidates.candidate(id),
  ).flatMap((candidate) =>
    candidate?.layerIndex === 0
      ? [{ ...candidate, lineage: [...model.lineage.keys(candidate.lineage)] }]
      : [],
  );
  model.dispose();
  return facts;
}

describe("candidates of a layer next to a stat layer", () => {
  for (const geom of ["point", "line", "col", "text"] as const)
    it(`gives the marks of ${geom} the same facts as without the stat layer`, () => {
      const layer = {
        geom,
        ...(geom === "text" && { aes: { label: { field: "g" } } }),
      } as Spec["layers"][number];
      const pick = (layers: Spec["layers"]) =>
        firstLayerFacts(layers).map(
          ({ rowIndex, xValue, yValue, colorValue, seriesId, seriesRank, lineage, autoMode }) => ({
            rowIndex,
            xValue,
            yValue,
            colorValue,
            seriesId,
            seriesRank,
            lineage,
            autoMode,
          }),
        );
      expect(pick([layer, smooth])).toEqual(pick([layer]));
    });

  it("keeps the values of the shared grid for a stacked area", () => {
    const area = { geom: "area", position: "stack", aes: { fill: { field: "g" } } } as const;
    const facts = firstLayerFacts([area, smooth]);
    expect(facts.length).toBeGreaterThan(0);
    // The grid gives each group a value at each x, so no mark is without a value.
    expect(facts.filter((fact) => fact.yValue === null)).toEqual([]);
  });

  // Series number of the rows x = 1, 2, 3, 4. In the right panel "b" comes first.
  for (const [name, facet, numbers] of [
    ["the rows that a filter keeps", undefined, [0, 1, 1, 0]],
    ["its own rows in each facet panel", { wrap: "p" }, [0, 1, 0, 1]],
  ] as const)
    it(`numbers the series from ${name}`, () => {
      const values = [
        { x: 1, y: 9, g: "hidden", p: "left" },
        { x: 1, y: 1, g: "a", p: "left" },
        { x: 2, y: 2, g: "b", p: "left" },
        { x: 3, y: 3, g: "b", p: "right" },
        { x: 4, y: 4, g: "a", p: "right" },
      ];
      const point = { geom: "point" } as const;
      const summary = { geom: "point", stat: "summary" } as const;
      const model = runPipeline(
        { ...spec([point, summary]), data: { values }, ...(facet && { facet }) },
        {
          width: 400,
          height: 300,
          rowFilters: [{ scale: "color", field: "g", mode: "exclude", values: ["hidden"] }],
        },
      );
      // Both layers use the same number for a series.
      for (const layerIndex of [0, 1]) {
        const series = new Map(
          Array.from({ length: model.candidates.size }, (_, id) => model.candidates.candidate(id)!)
            .filter((candidate) => candidate.layerIndex === layerIndex)
            .map((candidate) => [candidate.xValue, candidate.seriesId]),
        );
        expect([1, 2, 3, 4].map((x) => series.get(x))).toEqual([...numbers]);
      }
      model.dispose();
    });

  for (const facet of [undefined, { wrap: "g" }])
    it(`does not add work for the marks of a point layer${facet ? " in facet panels" : ""}`, () => {
      const point = { geom: "point" } as Spec["layers"][number];
      const model = runPipeline(
        { ...spec([point, smooth]), ...(facet && { facet }) },
        { width: 400, height: 300 },
      );
      const setEntry = spyOn(Map.prototype, "set");
      try {
        expect(model.candidates.candidate(0)).not.toBeNull();
        // The identity index stores the series number of each row by a text "panel:layer:row".
        const textKeys = setEntry.mock.calls.filter(
          ([key, value]) => /^\d+:0:\d+$/.test(String(key)) && typeof value === "number",
        );
        expect(textKeys).toEqual([]);
      } finally {
        setEntry.mockRestore();
        model.dispose();
      }
    });
});
