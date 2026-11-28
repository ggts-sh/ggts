/**
 * Horizontal discrete legend inter-item spacing, font-family measurement, and
 * Unicode Geometric Shapes regression tests (#2056).
 */
import { describe, expect, it } from "bun:test";
import { aes, gg, guideLegend, scaleColorDiscrete, scaleShapeDiscrete } from "@ggts-sh/spec";

import { FONT_METRICS } from "../src/layout/font-metrics.ts";
import { MetricsTableMeasurer } from "../src/layout/measure.ts";
import { buildLegends, type DiscreteLegendInput } from "../src/legend.ts";
import { runPipeline } from "../src/pipeline.ts";
import { registerAll } from "../src/register.ts";
import { renderToSVGString } from "../src/render-svg-full.ts";
import type { SceneDiscreteLegend } from "../src/scene.ts";

registerAll();

const helveticaMeasurer = new MetricsTableMeasurer(FONT_METRICS);

function horizontalLegend(
  labels: string[],
  theme?: { keyGap?: number; itemGap?: number; labelSize?: number },
  maxWidth = 600,
  title = "",
): SceneDiscreteLegend {
  const input: DiscreteLegendInput = {
    kind: "discrete",
    scale: "color",
    title,
    domain: labels,
    firstSeen: labels,
    colorOf: () => "#2b5c8f",
    appearance: {
      type: "legend",
      title,
      order: 0,
      position: "bottom",
      direction: "horizontal",
      ...(theme !== undefined && { theme }),
    },
  };
  const legend = buildLegends([input], "stable-domain", helveticaMeasurer, maxWidth, maxWidth + 80)
    .legends[0];
  if (legend?.type !== "discrete") throw new Error("expected discrete legend");
  return legend;
}

function labelEnd(
  legend: SceneDiscreteLegend,
  measurer: MetricsTableMeasurer,
  index: number,
): number {
  const entry = legend.entries[index]!;
  return (
    (entry.x ?? 0) +
    4 +
    legend.swatchSize +
    (legend.keyGap ?? 6) +
    measurer.measureWidth(entry.label, legend.labelSize ?? 11)
  );
}

function predictedClearance(
  legend: SceneDiscreteLegend,
  measurer: MetricsTableMeasurer,
  index: number,
): number {
  const next = legend.entries[index + 1]!;
  return (next.x ?? 0) + 4 - labelEnd(legend, measurer, index);
}

describe("horizontal discrete legend itemGap (#2056)", () => {
  it("allocates at least 16px between adjacent horizontal items by default", () => {
    const legend = horizontalLegend(["Alpha", "Beta", "Gamma"]);
    expect(legend.entries).toHaveLength(3);
    expect(legend.entries[0]!.y).toBe(legend.entries[1]!.y);
    expect(legend.entries[1]!.y).toBe(legend.entries[2]!.y);
    expect(predictedClearance(legend, helveticaMeasurer, 0)).toBeCloseTo(16, 6);
    expect(predictedClearance(legend, helveticaMeasurer, 1)).toBeCloseTo(16, 6);
    expect(predictedClearance(legend, helveticaMeasurer, 0)).toBeGreaterThanOrEqual(
      (legend.keyGap ?? 6) * 2.5,
    );
  });

  it("scales default itemGap to at least 2.5x keyGap when keyGap is widened", () => {
    const legend = horizontalLegend(["Alpha", "Beta"], { keyGap: 10 });
    expect(predictedClearance(legend, helveticaMeasurer, 0)).toBeCloseTo(25, 6);
  });

  it("honors explicit GuideThemeSpec itemGap overrides", () => {
    const wide = horizontalLegend(["Alpha", "Beta"], { itemGap: 28 });
    expect(predictedClearance(wide, helveticaMeasurer, 0)).toBeCloseTo(28, 6);

    const compact = horizontalLegend(["Alpha", "Beta"], { itemGap: 12 });
    expect(predictedClearance(compact, helveticaMeasurer, 0)).toBeCloseTo(12, 6);
  });

  it("does not reserve a spurious trailing itemGap after the final item on a row", () => {
    const legend = horizontalLegend(["Alpha", "Beta"], { itemGap: 32 });
    const lastLabelEnd = labelEnd(legend, helveticaMeasurer, 1);
    // Outer right margin stays PADDING (4px), not itemGap (32px).
    expect(legend.width - lastLabelEnd).toBeCloseTo(4, 6);
  });

  it("accounts for itemGap in adaptive title placement so titles never collide or mis-wrap", () => {
    const title = "Group";
    const labels = ["Alpha", "Beta"];
    const titleAlloc = helveticaMeasurer.measureWidth(title, 11) + 6;
    const item0 = 10 + 6 + helveticaMeasurer.measureWidth("Alpha", 11);
    const item1 = 10 + 6 + helveticaMeasurer.measureWidth("Beta", 11);
    // Exact width needed for left title + 2 items separated by itemGap (16) + left/right padding (4+4).
    const exactFit = Math.ceil(4 + titleAlloc + item0 + 16 + item1 + 4);

    const fits = horizontalLegend(labels, undefined, exactFit, title);
    expect(fits.titleHeight).toBe(0);
    expect(fits.entries[0]!.y).toBe(fits.entries[1]!.y);

    // Narrower than exactFit: adaptive placement must move the title above the keys.
    const wraps = horizontalLegend(labels, undefined, exactFit - 4, title);
    expect(wraps.titleHeight).toBeGreaterThan(0);
  });

  it("keeps guides with different itemGap unmerged in pipeline guide resolution", () => {
    const rows = [
      { x: 1, y: 2, group: "Alpha" },
      { x: 2, y: 4, group: "Beta" },
    ];
    const result = runPipeline(
      gg(rows, aes({ x: "x", y: "y", color: "group", shape: "group" }))
        .geomPoint()
        .scales({ ...scaleColorDiscrete(), ...scaleShapeDiscrete() })
        .labs({ color: "Group", shape: "Group" })
        .guides({
          color: guideLegend({ position: "bottom", theme: { itemGap: 16 } }),
          shape: guideLegend({ position: "bottom", theme: { itemGap: 28 } }),
        })
        .spec(),
      { width: 640, height: 320 },
    );
    expect(result.scene.legends).toHaveLength(2);
  });
});

describe("pipeline fontFamily measurement and horizontal SVG clearance (#2056)", () => {
  const symbolRows = [
    { x: 1, y: 2, group: "Opposite party (●)" },
    { x: 2, y: 4, group: "Same party (◆)" },
  ];
  const asciiRows = [
    { x: 1, y: 2, group: "Andalusia (solid)" },
    { x: 2, y: 4, group: "Spain (dashed)" },
  ];

  function buildHorizontalScene(
    rows: readonly { x: number; y: number; group: string }[],
    fontFamily: string,
  ): { legend: SceneDiscreteLegend; svg: string } {
    const spec = gg(rows, aes({ x: "x", y: "y", color: "group" }))
      .geomPoint()
      .guides({ color: guideLegend({ position: "bottom", direction: "horizontal" }) })
      .labs({ color: "" })
      .theme({ fontFamily, fontSize: 11.5, axisTextSize: 11.5 })
      .spec();
    const model = runPipeline(spec, { width: 640, height: 240 });
    const legend = model.scene.legends[0];
    if (legend?.type !== "discrete") throw new Error("expected discrete legend");
    const svg = renderToSVGString(spec, { width: 640, height: 240 });
    return { legend, svg };
  }

  it("allocates wider horizontal entry positions for Mona Sans and DejaVu Sans than Helvetica", () => {
    const helv = buildHorizontalScene(symbolRows, "Helvetica, Arial, sans-serif");
    const mona = buildHorizontalScene(symbolRows, '"Mona Sans", sans-serif');
    const dejavu = buildHorizontalScene(symbolRows, '"DejaVu Sans", sans-serif');

    expect(mona.legend.entries[1]!.x!).toBeGreaterThan(helv.legend.entries[1]!.x!);
    expect(dejavu.legend.entries[1]!.x!).toBeGreaterThan(helv.legend.entries[1]!.x!);

    // Against Chromium-measured widths from #2056:
    // Mona Sans "Opposite party (●)" @ 11.5px rendered at 99.5px; label starts at x=20.
    const monaNextSwatchX = (mona.legend.entries[1]!.x ?? 0) + 4;
    expect(monaNextSwatchX - (20 + 99.5)).toBeGreaterThanOrEqual(12);

    // DejaVu Sans "Opposite party (●)" @ 11.5px renders at 108.17px; label starts at x=20.
    const dejavuNextSwatchX = (dejavu.legend.entries[1]!.x ?? 0) + 4;
    expect(dejavuNextSwatchX - (20 + 108.17)).toBeGreaterThanOrEqual(12);

    // Rendered SVG coordinates match the scene geometry for both circle keys (point) and rect swatches (col).
    const keyLefts = [
      ...mona.svg.matchAll(
        /<g class="gg-legend-key"><circle[^>]*\bcx="([\d.]+)"[^>]*\br="([\d.]+)"/g,
      ),
    ].map((match) => Number(match[1]) - Number(match[2]));
    expect(keyLefts).toHaveLength(2);
    expect(keyLefts[1]! - (20 + 99.5)).toBeGreaterThanOrEqual(12);

    const colSvg = renderToSVGString(
      gg(symbolRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol()
        .guides({ fill: guideLegend({ position: "bottom", direction: "horizontal" }) })
        .labs({ fill: "" })
        .theme({ fontFamily: '"Mona Sans", sans-serif', fontSize: 11.5, axisTextSize: 11.5 })
        .spec(),
      { width: 640, height: 240 },
    );
    const swatchXs = [...colSvg.matchAll(/<rect class="gg-legend-swatch" x="([\d.]+)"/g)].map(
      (match) => Number(match[1]),
    );
    expect(swatchXs).toHaveLength(2);
    expect(swatchXs[1]! - (20 + 99.5)).toBeGreaterThanOrEqual(12);
  });

  it("maintains >= 12px clearance for plain ASCII labels in wider sans fonts", () => {
    const dejavu = buildHorizontalScene(asciiRows, '"DejaVu Sans", sans-serif');
    // DejaVu Sans "Andalusia (solid)" @ 11.5px renders at 95.58px; label starts at x=20.
    const nextSwatchX = (dejavu.legend.entries[1]!.x ?? 0) + 4;
    expect(nextSwatchX - (20 + 95.58)).toBeGreaterThanOrEqual(12);
  });
});
