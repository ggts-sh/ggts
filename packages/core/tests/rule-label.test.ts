import { describe, expect, it } from "bun:test";

import { aes, gg, type PortableSpec } from "@ggts-sh/spec";

import { runPipeline } from "../src/pipeline.ts";
import { renderToSVGString } from "../src/render-svg-full.ts";
import type { GlyphsBatch, ScenePanel, SegmentsBatch } from "../src/scene.ts";

const size = { width: 400, height: 300 };
const rows = [
  { x: 0, y: 1, day: "2026-01-01", category: "a" },
  { x: 10, y: 100, day: "2026-12-31", category: "c" },
];
const mapping = aes({ x: "x", y: "y" });

function batches(
  spec: PortableSpec,
  renderSize: { width: number; height: number } = size,
): {
  glyphs: GlyphsBatch;
  segments: SegmentsBatch;
  panel: ScenePanel;
} {
  const model = runPipeline(spec, renderSize);
  const glyphs = model.scene.batches.find((batch) => batch.kind === "glyphs");
  const segments = model.scene.batches.find((batch) => batch.kind === "segments");
  const panel = model.scene.panels[0];
  if (glyphs?.kind !== "glyphs") throw new Error("no rule label glyph batch");
  if (segments?.kind !== "segments") throw new Error("no rule segments batch");
  if (panel === undefined) throw new Error("no scene panel");
  return { glyphs, segments, panel };
}

function expectInsidePanel(glyphs: GlyphsBatch, panel: ScenePanel): void {
  for (let i = 0; i < glyphs.texts.length; i++) {
    const x = glyphs.positions[i * 2]!;
    const y = glyphs.positions[i * 2 + 1]!;
    const width = glyphs.boxWidths![i]!;
    const height = glyphs.boxHeights![i]!;
    const left =
      glyphs.anchor === "start" ? x : glyphs.anchor === "end" ? x - width : x - width / 2;
    expect(left).toBeGreaterThanOrEqual(-0.001);
    expect(left + width).toBeLessThanOrEqual(panel.width + 0.001);
    expect(y - height / 2).toBeGreaterThanOrEqual(-0.001);
    expect(y + height / 2).toBeLessThanOrEqual(panel.height + 0.001);
  }
}

describe("annotation rule labels", () => {
  it("uses orientation-specific defaults for rule, hline, and vline", () => {
    const horizontal = batches(
      gg(rows, mapping).geomHline({ yintercept: 10, label: "Target" }).spec(),
    );
    expect(horizontal.glyphs.texts).toEqual(["Target"]);
    expect(horizontal.glyphs.anchor).toBe("end");
    expect(horizontal.glyphs.positions[0]).toBeCloseTo(horizontal.panel.width, 4);
    expect(horizontal.glyphs.positions[1]).toBeCloseTo(
      horizontal.segments.segments[1]! - 4 - horizontal.glyphs.boxHeights![0]! / 2,
    );
    expectInsidePanel(horizontal.glyphs, horizontal.panel);

    const vertical = batches(gg(rows, mapping).geomVline({ xintercept: 5, label: "Event" }).spec());
    expect(vertical.glyphs.texts).toEqual(["Event"]);
    expect(vertical.glyphs.anchor).toBe("start");
    expect(vertical.glyphs.positions[0]).toBeCloseTo(vertical.segments.segments[0]! + 4, 4);
    expect(vertical.glyphs.positions[1]).toBeCloseTo(vertical.glyphs.boxHeights![0]! / 2, 4);
    expectInsidePanel(vertical.glyphs, vertical.panel);

    const rule = batches(gg(rows, mapping).geomRule({ yintercept: 10, label: "Rule" }).spec());
    expect(rule.glyphs.texts).toEqual(["Rule"]);
  });

  it("honors alignment along horizontal and vertical rule spans", () => {
    for (const [labelAlign, anchor, fraction] of [
      ["start", "start", 0],
      ["center", "middle", 0.5],
      ["end", "end", 1],
    ] as const) {
      const { glyphs, panel } = batches(
        gg(rows, mapping).geomHline({ yintercept: 10, label: labelAlign, labelAlign }).spec(),
      );
      expect(glyphs.anchor).toBe(anchor);
      expect(glyphs.positions[0]).toBeCloseTo(panel.width * fraction, 4);
      expectInsidePanel(glyphs, panel);
    }

    for (const [labelAlign, fraction] of [
      ["start", 0],
      ["center", 0.5],
      ["end", 1],
    ] as const) {
      const { glyphs, panel } = batches(
        gg(rows, mapping).geomVline({ xintercept: 5, label: labelAlign, labelAlign }).spec(),
      );
      const height = glyphs.boxHeights![0]!;
      expect(glyphs.positions[1]).toBeCloseTo(height / 2 + (panel.height - height) * fraction, 4);
      expectInsidePanel(glyphs, panel);
    }
  });

  it("flips to the other side near panel edges and respects labelOffset", () => {
    const horizontal = batches(
      gg(rows, mapping)
        .geomPoint()
        .scaleYContinuous({ expand: { mult: 0 }, nice: false })
        .geomHline({ yintercept: 100, label: "Top", labelOffset: 7 })
        .spec(),
    );
    expect(horizontal.glyphs.positions[1]).toBeCloseTo(
      horizontal.segments.segments[1]! + 7 + horizontal.glyphs.boxHeights![0]! / 2,
    );
    expectInsidePanel(horizontal.glyphs, horizontal.panel);

    const vertical = batches(
      gg(rows, mapping)
        .geomPoint()
        .scaleXContinuous({ expand: { mult: 0 }, nice: false })
        .geomVline({ xintercept: 10, label: "Right", labelOffset: 7 })
        .spec(),
    );
    expect(vertical.glyphs.anchor).toBe("end");
    expect(vertical.glyphs.positions[0]).toBeCloseTo(vertical.segments.segments[0]! - 7, 4);
    expectInsidePanel(vertical.glyphs, vertical.panel);
  });

  it("places labels on continuous, temporal, log, and discrete axes", () => {
    const specs = [
      gg(rows, mapping).geomHline({ yintercept: 10, label: "continuous" }).spec(),
      gg(rows, mapping).scaleYLog10().geomHline({ yintercept: 10, label: "log" }).spec(),
      gg(rows, aes({ x: "day", y: "y" }))
        .scaleXDate()
        .geomVline({ xintercept: "2026-06-01", label: "temporal" })
        .spec(),
      gg(rows, aes({ x: "category", y: "y" }))
        .scaleXDiscrete()
        .geomVline({ xintercept: "b", label: "discrete" })
        .spec(),
    ];
    for (const spec of specs) {
      const { glyphs, panel } = batches(spec);
      expect(glyphs.texts).toHaveLength(1);
      expect(Number.isFinite(glyphs.positions[0])).toBe(true);
      expect(Number.isFinite(glyphs.positions[1])).toBe(true);
      expectInsidePanel(glyphs, panel);
    }
  });

  it("renders boolean and colored halos through headless SVG", () => {
    const themed = gg(rows, mapping)
      .geomHline({ yintercept: 10, label: "Themed", halo: true })
      .spec();
    const themedGlyphs = batches(themed).glyphs;
    expect(themedGlyphs.halo).toBe(true);
    expect(renderToSVGString(themed, size)).toContain('paint-order="stroke"');

    const colored = gg(rows, mapping)
      .geomHline({ yintercept: 10, label: "Colored", halo: "#f8fafc" })
      .spec();
    expect(batches(colored).glyphs.haloColor).toBe("#f8fafc");
    const svg = renderToSVGString(colored, size);
    expect(svg).toContain('stroke="#f8fafc"');
    expect(svg).toContain(">Colored</text>");
  });

  it("labels every intercept and follows coordinate flipping", () => {
    const multiple = runPipeline(
      gg(rows, mapping)
        .geomPoint()
        .scaleXContinuous({ expand: { mult: 0 }, nice: false })
        .scaleYContinuous({ expand: { mult: 0 }, nice: false })
        .geomRule({ xintercept: [0, 10], yintercept: [1, 100], label: "Boundary" })
        .spec(),
      size,
    );
    const labels = multiple.scene.batches.filter((batch) => batch.kind === "glyphs");
    expect(labels.flatMap((batch) => batch.texts)).toEqual([
      "Boundary",
      "Boundary",
      "Boundary",
      "Boundary",
    ]);
    expect(labels[0]?.anchor).toBe("start");
    expect(labels[1]?.anchor).toBe("end");
    for (const label of labels) expectInsidePanel(label, multiple.scene.panels[0]!);

    const flipped = batches(
      gg(rows, mapping)
        .geomPoint()
        .geomHline({ yintercept: 10, label: "Flipped" })
        .coordFlip()
        .spec(),
    );
    expect(flipped.segments.segments[0]).toBeCloseTo(flipped.segments.segments[2]!, 4);
    expect(flipped.glyphs.anchor).toBe("start");
    expect(flipped.glyphs.positions[0]).toBeCloseTo(flipped.segments.segments[0]! + 4, 4);
    expectInsidePanel(flipped.glyphs, flipped.panel);
  });

  it("fits oversized labels without abandoning labelAlign", () => {
    const longLabel = "A target threshold whose full text cannot fit within the panel";
    const horizontal = batches(
      gg(rows, mapping)
        .geomPoint()
        .geomHline({ yintercept: 10, label: longLabel, labelAlign: "end" })
        .spec(),
      { width: 180, height: 120 },
    );
    expect(horizontal.glyphs.texts[0]).toEndWith("…");
    expect(horizontal.glyphs.anchor).toBe("end");
    expectInsidePanel(horizontal.glyphs, horizontal.panel);

    const vertical = batches(
      gg(rows, mapping)
        .geomPoint()
        .geomVline({ xintercept: 5, label: longLabel, labelAlign: "start" })
        .spec(),
      { width: 180, height: 48 },
    );
    expectInsidePanel(vertical.glyphs, vertical.panel);
    expect(vertical.glyphs.size).toBeLessThanOrEqual(11);
  });

  it("does not add inspection candidates for presentation labels", () => {
    const withoutLabel = runPipeline(
      gg(rows, mapping).geomPoint().geomHline({ yintercept: 10 }).spec(),
      size,
    );
    const withLabel = runPipeline(
      gg(rows, mapping).geomPoint().geomHline({ yintercept: 10, label: "Target" }).spec(),
      size,
    );
    expect(withLabel.candidates.size).toBe(withoutLabel.candidates.size);
  });

  it("does not duplicate a constant label across data-driven rules", () => {
    const model = runPipeline(
      gg(rows, mapping)
        .geomRule({ aes: { x: null, y: "y" }, label: "Data driven" })
        .spec(),
      size,
    );
    expect(model.scene.batches.some((batch) => batch.kind === "glyphs")).toBe(false);
  });
});
