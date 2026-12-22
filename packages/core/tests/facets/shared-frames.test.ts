/** A layer that shows the same rows in several facet panels computes its statistic once. */
import { describe, expect, it } from "bun:test";

import { aes, gg } from "@ggts-sh/spec";

import { runPipeline } from "../../src/pipeline.ts";
import { preparePanels } from "../../src/pipeline/prepare-panels.ts";

const size = { width: 640, height: 400 };
const rows = Array.from({ length: 24 }, (_, i) => ({
  x: i,
  y: (i * 7) % 11,
  row: `r${i % 2}`,
  col: `c${i % 3}`,
}));
const withoutPanel = rows.map(({ x, y }) => ({ x, y }));
const withRowOnly = rows.map(({ x, y, row }) => ({ x, y, row }));

describe("shared facet frames", () => {
  it("builds one frame for each distinct set of rows", () => {
    const { panelFrames } = preparePanels(
      gg(rows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .geomSmooth({ data: withoutPanel, method: "lm" })
        .geomSmooth({ data: withRowOnly, method: "lm" })
        .facet({ rows: "row", cols: "col" })
        .spec(),
      size,
      [],
      [],
    );
    expect(panelFrames).toHaveLength(6);
    const distinct = [0, 1, 2].map((layer) => new Set(panelFrames.map((f) => f[layer])).size);
    expect(distinct).toEqual([6, 1, 2]);
  });

  it("builds one frame for all panels without rows", () => {
    const { panelFrames } = preparePanels(
      gg(rows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .geomSmooth({ data: rows.filter((row) => row.col === "c0"), method: "lm" })
        .facet({ wrap: "col" })
        .spec(),
      size,
      [],
      [],
    );
    const [first, second, third] = panelFrames.map((frames) => frames[1]!);
    expect(first!.n).toBeGreaterThan(0);
    expect(second!.n).toBe(0);
    expect(third).toBe(second);
  });

  it("reports the diagnostics of a shared frame once, in layer order", () => {
    const { warnings, advisories } = runPipeline(
      gg(rows, aes({ x: "x", y: "y" }))
        .geomSmooth()
        .geomSmooth({ data: withoutPanel.slice(0, 1), method: "lm" })
        .geomPoint({ data: withoutPanel, position: "jitter" })
        .facet({ wrap: "col" })
        .spec(),
      size,
    );
    expect(warnings.map((warning) => warning.code)).toEqual([
      "smooth-group-dropped",
      "empty-layer",
    ]);
    expect(advisories.map((advisory) => advisory.code)).toEqual([
      "smooth-method-inferred",
      "jitter-seeded",
      "scale-type-inferred",
      "scale-type-inferred",
    ]);
  });

  it("keeps the source rows of the shared marks in each panel", () => {
    const model = runPipeline(
      gg(rows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .geomBin2d({ data: withoutPanel.slice(0, 4), bins: 2 })
        .facet({ wrap: "col" })
        .spec(),
      size,
    );
    const sources = [new Set<number>(), new Set<number>(), new Set<number>()];
    for (let id = 0; id < model.candidates.size; id++) {
      const mark = model.candidates.candidate(id)!;
      if (mark.layerIndex !== 1) continue;
      for (const key of model.lineage.keys(mark.lineage)) sources[mark.panelIndex]!.add(key);
    }
    const shared = new Set([24, 25, 26, 27]);
    expect(sources).toEqual([shared, shared, shared]);
  });
});
