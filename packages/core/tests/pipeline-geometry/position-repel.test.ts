import { describe, expect, it } from "bun:test";
import { aes, gg, guideNone, type PortableSpec } from "@ggts-sh/spec";
import { runPipeline } from "../../src/pipeline.ts";
import { renderToSVGString } from "../../src/render-svg-full.ts";
import type { GlyphsBatch } from "../../src/scene.ts";

const size = { width: 480, height: 240 };

function endpointSpec(minGap = 4, geom: "text" | "label" = "text"): PortableSpec {
  const plot = gg(
    {
      year: [2023, 2024, 2023, 2024],
      value: [10, 10.1, 10.04, 10.095],
      series: ["Alpha series", "Alpha series", "Beta series", "Beta series"],
    },
    aes({ x: "year", y: "value", color: "series" }),
  ).geomLine();
  const options = {
    stat: "manual",
    fun: "last",
    aes: { label: "series" },
    position: "repel",
    positionParams: {
      direction: "y",
      minGap,
      leader: true,
      leaderColor: "#123456",
      leaderWidth: 2,
    },
    anchor: "start",
    dx: 6,
  } as const;
  return (geom === "text" ? plot.geomText(options) : plot.geomLabel(options))
    .guides({ color: guideNone() })
    .spec();
}

function glyphBatch(spec: PortableSpec): GlyphsBatch {
  const batch = runPipeline(spec, size).scene.batches.find((b) => b.kind === "glyphs");
  if (batch?.kind !== "glyphs") throw new Error("missing glyph batch");
  return batch;
}

describe("position repel", () => {
  it("separates endpoint text by measured height plus minGap deterministically", () => {
    const first = glyphBatch(endpointSpec());
    const second = glyphBatch(endpointSpec());
    const padding = first.boxPadding ?? 0;
    const visibleHeight0 = first.boxHeights![0]! - 2 * padding;
    const visibleHeight1 = first.boxHeights![1]! - 2 * padding;
    const distance = Math.abs(first.positions[1]! - first.positions[3]!);

    expect(distance).toBeGreaterThanOrEqual((visibleHeight0 + visibleHeight1) / 2 + 4 - 1e-4);
    expect([...first.positions]).toEqual([...second.positions]);
  });

  it("relaxes labels horizontally and keeps them inside the panel", () => {
    const spec = gg(
      { x: [1, 1.001], y: [10, 10], label: ["wide A", "wide B"] },
      aes({ x: "x", y: "y", label: "label" }),
    )
      .geomText({ position: "repel", positionParams: { direction: "x", minGap: 4 } })
      .spec();
    const model = runPipeline(spec, size);
    const batch = model.scene.batches[0] as GlyphsBatch;
    const panel = model.scene.panels[0]!;
    const padding = batch.boxPadding ?? 0;
    const half0 = (batch.boxWidths![0]! - 2 * padding) / 2;
    const half1 = (batch.boxWidths![1]! - 2 * padding) / 2;
    const x0 = batch.positions[0]!;
    const x1 = batch.positions[2]!;

    expect(Math.abs(x1 - x0)).toBeGreaterThanOrEqual(half0 + half1 + 4 - 1e-4);
    expect(Math.min(x0 - half0, x1 - half1)).toBeGreaterThanOrEqual(-1e-4);
    expect(Math.max(x0 + half0, x1 + half1)).toBeLessThanOrEqual(panel.width + 1e-4);
  });

  it("applies the same measured relaxation to boxed labels", () => {
    const batch = glyphBatch(endpointSpec(4, "label"));
    const distance = Math.abs(batch.positions[1]! - batch.positions[3]!);
    const required = (batch.boxHeights![0]! + batch.boxHeights![1]!) / 2 + 4;
    expect(distance).toBeGreaterThanOrEqual(required - 1e-4);
  });

  it("clamps relaxed endpoint labels to the vertical panel bounds", () => {
    const batch = glyphBatch(endpointSpec());
    const panel = runPipeline(endpointSpec(), size).scene.panels[0]!;
    for (let i = 0; i < batch.texts.length; i++) {
      const half = (batch.boxHeights![i]! - 2 * (batch.boxPadding ?? 0)) / 2;
      const y = batch.positions[i * 2 + 1]!;
      expect(y - half).toBeGreaterThanOrEqual(-1e-4);
      expect(y + half).toBeLessThanOrEqual(panel.height + 1e-4);
    }
  });

  it("reserves a label gutter beside every facet panel", () => {
    const facets = ["one", "two"];
    const data = facets.flatMap((facet) => [
      { year: 2023, value: 10, series: "Alpha series", facet },
      { year: 2024, value: 10.1, series: "Alpha series", facet },
      { year: 2023, value: 10.04, series: "Beta series", facet },
      { year: 2024, value: 10.095, series: "Beta series", facet },
    ]);
    const spec = gg(data, aes({ x: "year", y: "value", color: "series" }))
      .geomLine()
      .geomText({
        stat: "manual",
        fun: "last",
        aes: { label: "series" },
        position: "repel",
        anchor: "start",
        dx: 6,
      })
      .facet({ wrap: "facet" })
      .guides({ color: guideNone() })
      .spec();
    const model = runPipeline(spec, size);
    const panels = model.scene.panels.toSorted((a, b) => a.x - b.x);
    const glyphs = model.scene.batches.filter((batch) => batch.kind === "glyphs");

    for (const batch of glyphs) {
      const panel = panels[batch.panelIndex]!;
      const next = panels[batch.panelIndex + 1];
      const padding = batch.boxPadding ?? 0;
      for (let i = 0; i < batch.texts.length; i++) {
        const right = panel.x + batch.positions[i * 2]! + batch.boxWidths![i]! - 2 * padding;
        expect(right).toBeLessThanOrEqual((next?.x ?? size.width) + 1e-4);
      }
    }
  });

  it("reserves the gutter for the rightmost band endpoint", () => {
    const spec = gg(
      {
        category: ["a", "b", "c", "d"],
        value: [1, 2, 3, 4],
        label: ["a", "b", "c", "a long endpoint label"],
      },
      aes({ x: "category", y: "value", label: "label" }),
    )
      .geomText({ position: "repel", anchor: "start", dx: 6 })
      .spec();
    const model = runPipeline(spec, { width: 240, height: 240 });
    const panel = model.scene.panels[0]!;
    const batch = model.scene.batches[0] as GlyphsBatch;
    const last = batch.texts.length - 1;
    const right =
      panel.x + batch.positions[last * 2]! + batch.boxWidths![last]! - 2 * (batch.boxPadding ?? 0);

    expect(right).toBeLessThanOrEqual(240);
  });

  it("reserves the right gutter and draws leaders from exact data anchors", () => {
    const spec = endpointSpec();
    const model = runPipeline(spec, size);
    const panel = model.scene.panels[0]!;
    const batch = glyphBatch(spec);
    const padding = batch.boxPadding ?? 0;
    const rightEdges = batch.texts.map(
      (_, i) => panel.x + batch.positions[i * 2]! + batch.boxWidths![i]! - 2 * padding,
    );

    expect(Math.max(...rightEdges)).toBeLessThanOrEqual(size.width);
    expect(batch.clip).toBe(false);
    expect(batch.repelAnchors).toBeDefined();
    for (let i = 0; i < batch.texts.length; i++) {
      expect(batch.repelAnchors![i * 2]!).toBeCloseTo(batch.positions[i * 2]! - 6, 4);
    }

    const svg = renderToSVGString(spec, size);
    expect(svg).toContain('class="gg-repel-leader"');
    expect(svg).toContain('stroke="#123456"');
    expect(svg).toContain('stroke-width="2"');
  });
});
