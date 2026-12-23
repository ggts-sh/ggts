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

  it("numbers the series of each facet panel from its own rows", () => {
    const values = [
      { x: 1, y: 1, g: "a", p: "left" },
      { x: 2, y: 2, g: "b", p: "left" },
      { x: 1, y: 3, g: "b", p: "right" },
      { x: 2, y: 4, g: "a", p: "right" },
    ];
    const point = { geom: "point" } as const;
    const summary = { geom: "point", stat: "summary" } as const;
    const model = runPipeline(
      { ...spec([point, summary]), data: { values }, facet: { wrap: "p" } },
      { width: 400, height: 300 },
    );
    const series = (layerIndex: number) =>
      Array.from({ length: model.candidates.size }, (_, id) => model.candidates.candidate(id))
        .filter((candidate) => candidate?.layerIndex === layerIndex)
        .map((candidate) => [candidate!.colorValue, candidate!.panelIndex, candidate!.seriesId]);
    // Both layers use one number for a series, and "b" comes first in the right panel.
    expect(series(0)).toEqual([
      ["a", 0, 0],
      ["b", 0, 1],
      ["b", 1, 0],
      ["a", 1, 1],
    ]);
    expect(new Set(series(1).map(String))).toEqual(new Set(series(0).map(String)));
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
