import { describe, expect, it } from "bun:test";

import {
  aes,
  gg,
  guideLegend,
  scaleColorDiscrete,
  scaleColorManual,
  scaleFillDiscrete,
  scaleShapeDiscrete,
  scaleShapeManual,
} from "@ggts-sh/spec";

import { runPipeline } from "../src/pipeline.js";
import { renderLegend } from "../src/render-svg-legend.js";
import { renderToSVGString } from "../src/render-svg-full.js";
import type { SceneDiscreteLegend } from "../src/scene.js";
import { resolveTheme } from "../src/theme.js";

const seriesRows = [
  { x: 1, y: 2, cohort: "Control", alt: "Control" },
  { x: 2, y: 4, cohort: "Control", alt: "Treatment" },
  { x: 1, y: 3, cohort: "Treatment", alt: "Treatment" },
  { x: 2, y: 1, cohort: "Treatment", alt: "Control" },
];

function discrete(build: ReturnType<typeof gg>): SceneDiscreteLegend[] {
  return runPipeline(build.spec(), { width: 720, height: 360 }).scene.legends.filter(
    (legend): legend is SceneDiscreteLegend => legend.type === "discrete",
  );
}

describe("multi-layer discrete legend merging", () => {
  it("merges color and shape across GeomLine + GeomPoint when both map the same field", () => {
    const legends = discrete(
      gg(seriesRows, aes({ x: "x", y: "y", color: "cohort" }))
        .geomLine()
        .geomPoint({ aes: aes({ shape: "cohort" }) }),
    );
    expect(legends).toHaveLength(1);
    expect(legends[0]?.aesthetics).toEqual(["color", "shape"]);
    expect(legends[0]?.entries.map((entry) => entry.value)).toEqual(["Control", "Treatment"]);
    expect(new Set(legends[0]?.entries.map((entry) => entry.shape)).size).toBe(2);
  });

  it("merges color, shape, and linetype across GeomLine + GeomPoint on the same field", () => {
    const legends = discrete(
      gg(seriesRows, aes({ x: "x", y: "y", color: "cohort" }))
        .geomLine({ aes: aes({ linetype: "cohort" }) })
        .geomPoint({ aes: aes({ shape: "cohort" }) }),
    );
    expect(legends).toHaveLength(1);
    expect(legends[0]?.aesthetics).toEqual(["color", "shape", "linetype"]);
    expect(new Set(legends[0]?.entries.map((entry) => entry.shape)).size).toBe(2);
    expect(new Set(legends[0]?.entries.map((entry) => entry.linetype)).size).toBe(2);
  });

  it("merges color and shape across GeomSegment + GeomPoint when segment maps color", () => {
    const segments = [
      { cat: "Alpha", x0: 1, x1: 4, cohort: "Control" },
      { cat: "Beta", x0: 2, x1: 5, cohort: "Treatment" },
    ];
    const points = [
      { cat: "Alpha", x: 1, cohort: "Control" },
      { cat: "Beta", x: 5, cohort: "Treatment" },
    ];
    const legends = discrete(
      gg(segments, aes({ x: "x0", y: "cat" }))
        .geomSegment({ aes: aes({ x: "x0", xend: "x1", y: "cat", yend: "cat", color: "cohort" }) })
        .geomPoint({
          data: points,
          aes: aes({ x: "x", y: "cat", color: "cohort", shape: "cohort" }),
        }),
    );
    expect(legends).toHaveLength(1);
    expect(legends[0]?.aesthetics).toEqual(["color", "shape"]);
  });

  it("keeps guides separate when a line layer maps a conflicting color field", () => {
    const legends = discrete(
      gg(seriesRows, aes({ x: "x", y: "y" }))
        .geomLine({ aes: aes({ color: "alt" }) })
        .geomPoint({ aes: aes({ color: "cohort", shape: "cohort" }) }),
    );
    expect(legends).toHaveLength(2);
    expect(legends.map((legend) => legend.aesthetics)).toEqual([["color"], ["shape"]]);
  });

  it("keeps guides separate when points map shape without mapping color", () => {
    const legends = discrete(
      gg(seriesRows, aes({ x: "x", y: "y" }))
        .geomLine({ aes: aes({ color: "cohort" }) })
        .geomPoint({ aes: aes({ shape: "cohort" }) }),
    );
    expect(legends).toHaveLength(2);
    expect(legends.map((legend) => legend.aesthetics)).toEqual([["color"], ["shape"]]);
  });

  it("keeps guides separate when another point layer accepts shape but leaves it unmapped", () => {
    const legends = discrete(
      gg(seriesRows, aes({ x: "x", y: "y", color: "cohort" }))
        .geomPoint()
        .geomPoint({ aes: aes({ shape: "cohort" }) }),
    );
    expect(legends).toHaveLength(2);
    expect(legends.map((legend) => legend.aesthetics)).toEqual([["color"], ["shape"]]);
  });
});

describe("mixed scale families and primary paint guide inheritance", () => {
  it("merges ordinal color with manual shape when guides.color sets position, direction, and title", () => {
    const legends = discrete(
      gg(seriesRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
        .geomPoint()
        .scales({
          ...scaleColorDiscrete(),
          ...scaleShapeManual({ domain: ["Control", "Treatment"], values: ["circle", "triangle"] }),
        })
        .guides({
          color: guideLegend({ position: "bottom", direction: "horizontal", title: "Study arm" }),
        }),
    );
    expect(legends).toHaveLength(1);
    expect(legends[0]?.aesthetics).toEqual(["color", "shape"]);
    expect(legends[0]?.position).toBe("bottom");
    expect(legends[0]?.direction).toBe("horizontal");
    expect(legends[0]?.title).toBe("Study arm");
    expect(legends[0]?.entries.map((entry) => entry.shape)).toEqual(["circle", "triangle"]);
    expect(legends[0]?.entries.every((entry) => entry.hasPaint === true)).toBe(true);
  });

  it("merges manual color with ordinal shape and inherits labs.color title when labs.shape is unset", () => {
    const legends = discrete(
      gg(seriesRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
        .geomPoint()
        .scales({
          ...scaleColorManual({
            domain: ["Control", "Treatment"],
            values: ["#1f77b4", "#d62728"],
          }),
          ...scaleShapeDiscrete(),
        })
        .labs({ color: "Study arm" })
        .guides({ color: guideLegend({ position: "bottom" }) }),
    );
    expect(legends).toHaveLength(1);
    expect(legends[0]?.aesthetics).toEqual(["color", "shape"]);
    expect(legends[0]?.position).toBe("bottom");
    expect(legends[0]?.title).toBe("Study arm");
    expect(legends[0]?.entries.map((entry) => entry.color)).toEqual(["#1f77b4", "#d62728"]);
  });

  it("merges a GeomSegment + GeomPoint dumbbell chart without duplicating guide configs", () => {
    const connectors = [
      { metric: "Latency", before: 12, after: 8 },
      { metric: "Errors", before: 20, after: 11 },
    ];
    const endpoints = [
      { metric: "Latency", value: 12, period: "Before" },
      { metric: "Latency", value: 8, period: "After" },
      { metric: "Errors", value: 20, period: "Before" },
      { metric: "Errors", value: 11, period: "After" },
    ];
    const legends = discrete(
      gg(connectors, aes({ x: "before", y: "metric" }))
        .geomSegment({
          aes: aes({ x: "before", xend: "after", y: "metric", yend: "metric" }),
        })
        .geomPoint({
          data: endpoints,
          aes: aes({ x: "value", y: "metric", color: "period", shape: "period" }),
        })
        .scales({
          ...scaleColorDiscrete(),
          ...scaleShapeManual({ domain: ["Before", "After"], values: ["circle-open", "circle"] }),
        })
        .guides({
          color: guideLegend({ position: "bottom", direction: "horizontal", title: "Period" }),
        }),
    );
    expect(legends).toHaveLength(1);
    expect(legends[0]?.aesthetics).toEqual(["color", "shape"]);
    expect(legends[0]?.position).toBe("bottom");
    expect(legends[0]?.direction).toBe("horizontal");
    expect(legends[0]?.title).toBe("Period");
    expect(legends[0]?.entries.map((entry) => entry.shape)).toEqual(["circle-open", "circle"]);
    expect(legends[0]?.entries.every((entry) => entry.linetype === undefined)).toBe(true);
  });

  it("does not inherit position onto a secondary guide split by an explicit conflicting title", () => {
    const legends = discrete(
      gg(seriesRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
        .geomPoint()
        .scales({ ...scaleColorDiscrete(), ...scaleShapeDiscrete() })
        .labs({ color: "Color cohort", shape: "Shape cohort" })
        .guides({ color: guideLegend({ position: "bottom" }) }),
    );
    expect(legends).toHaveLength(2);
    const colorLegend = legends.find((legend) => legend.scale === "color");
    const shapeLegend = legends.find((legend) => legend.scale === "shape");
    expect(colorLegend?.position).toBe("bottom");
    expect(shapeLegend?.position).toBe("right");
  });

  it("merges a secondary guide at most once when color and fill have distinct palettes", () => {
    const legends = discrete(
      gg(seriesRows, aes({ x: "x", y: "y", color: "cohort", fill: "cohort", shape: "cohort" }))
        .geomPoint()
        .scales({
          ...scaleColorDiscrete({ range: ["#1f77b4", "#d62728"] }),
          ...scaleFillDiscrete({ range: ["#2ca02c", "#ff7f0e"] }),
          ...scaleShapeManual({ domain: ["Control", "Treatment"], values: ["circle", "square"] }),
        })
        .guides({
          color: guideLegend({ position: "bottom", title: "Stroke" }),
          fill: guideLegend({ position: "right", title: "Fill" }),
        }),
    );
    expect(legends).toHaveLength(2);
    expect(legends.map((legend) => legend.aesthetics)).toEqual([["color", "shape"], ["fill"]]);
  });

  it("keeps guides separate when secondary guide explicitly sets a different position", () => {
    const legends = discrete(
      gg(seriesRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
        .geomPoint()
        .scales({
          ...scaleColorDiscrete(),
          ...scaleShapeManual({ domain: ["Control", "Treatment"], values: ["circle", "square"] }),
        })
        .guides({
          color: guideLegend({ position: "bottom", title: "Cohort" }),
          shape: guideLegend({ position: "right" }),
        }),
    );
    expect(legends).toHaveLength(2);
    expect(legends.find((legend) => legend.scale === "color")?.position).toBe("bottom");
    expect(legends.find((legend) => legend.scale === "shape")?.position).toBe("right");
  });
});

function extractLegendSvg(svg: string): string {
  const match = svg.match(/<g class="gg-legend [\s\S]*?<\/g>(?=<\/svg>)/);
  if (match === null) throw new Error("expected legend group in SVG");
  return match[0];
}

describe("composite line+point legend keys and SVG snapshots", () => {
  it("attaches stroke linetype and renders composite colored line+point keys for GeomLine + GeomPoint", () => {
    const plot = gg(seriesRows, aes({ x: "x", y: "y", color: "cohort" }))
      .geomLine()
      .geomPoint({ aes: aes({ shape: "cohort" }) })
      .scales({
        ...scaleColorManual({ domain: ["Control", "Treatment"], values: ["#1f77b4", "#d62728"] }),
        ...scaleShapeManual({ domain: ["Control", "Treatment"], values: ["circle", "triangle"] }),
      })
      .guides({ color: guideLegend({ title: "Cohort" }) });

    const legends = discrete(plot);
    expect(legends).toHaveLength(1);
    expect(legends[0]?.aesthetics).toEqual(["color", "shape"]);
    expect(legends[0]?.entries.map((entry) => entry.linetype)).toEqual(["solid", "solid"]);
    expect(legends[0]?.entries.map((entry) => entry.shape)).toEqual(["circle", "triangle"]);

    const svg = renderToSVGString({ ...plot.spec(), edition: 2 }, { width: 720, height: 360 });
    const legendSvg = extractLegendSvg(svg);
    expect(legendSvg).not.toContain("gg-legend-swatch");
    // Exact legend SVG snapshot: two composite <g class="gg-legend-key"> groups,
    // each drawing a colored horizontal <line> with the centered pointShape on top.
    expect(legendSvg).toBe(
      '<g class="gg-legend gg-legend-color gg-legend-right gg-legend-vertical" transform="translate(641,8)">' +
        '<text class="gg-legend-title" x="4" y="11" font-size="11" font-weight="bold" fill="var(--gg-ink, #262626)">Cohort</text>' +
        '<g class="gg-legend-key"><line x1="4" y1="30" x2="14" y2="30" stroke="#1f77b4" stroke-width="1.5"/><circle class="gg-shape-circle" cx="9" cy="30" r="3" fill="#1f77b4"/></g>' +
        '<text class="gg-legend-label" x="20" y="30" dy="0.32em" font-size="11.5" fill="var(--gg-ink, #262626)">Control</text>' +
        '<g class="gg-legend-key"><line x1="4" y1="54" x2="14" y2="54" stroke="#d62728" stroke-width="1.5"/><path class="gg-shape-triangle" d="M9 50.4L12.3 56.7L5.7 56.7Z" fill="#d62728"/></g>' +
        '<text class="gg-legend-label" x="20" y="54" dy="0.32em" font-size="11.5" fill="var(--gg-ink, #262626)">Treatment</text>' +
        "</g>",
    );
  });

  it("preserves constant and scaled linetypes on composite line+point keys", () => {
    const dashedPlot = gg(seriesRows, aes({ x: "x", y: "y", color: "cohort" }))
      .geomLine({ aes: aes({ linetype: { value: "dashed" } }) })
      .geomPoint({ aes: aes({ shape: "cohort" }) });
    const dashedLegend = discrete(dashedPlot)[0]!;
    expect(dashedLegend.entries.map((entry) => entry.linetype)).toEqual(["dashed", "dashed"]);
    const dashedSvg = extractLegendSvg(
      renderToSVGString(dashedPlot.spec(), { width: 720, height: 360 }),
    );
    expect(dashedSvg).toContain('<g class="gg-legend-key"><line ');
    expect(dashedSvg).toContain('stroke-dasharray="6 4"');

    const scaledPlot = gg(seriesRows, aes({ x: "x", y: "y", color: "cohort" }))
      .geomLine({ aes: aes({ linetype: "cohort" }) })
      .geomPoint({ aes: aes({ shape: "cohort" }) });
    const scaledLegend = discrete(scaledPlot)[0]!;
    expect(scaledLegend.aesthetics).toEqual(["color", "shape", "linetype"]);
    expect(new Set(scaledLegend.entries.map((entry) => entry.linetype)).size).toBe(2);
    const scaledSvg = extractLegendSvg(
      renderToSVGString(scaledPlot.spec(), { width: 720, height: 360 }),
    );
    expect(scaledSvg).toContain('stroke-dasharray="6 4"');
    expect(scaledSvg).toContain("gg-shape-");
  });

  it("renders colored point-shape SVG snapshot for mixed ordinal color + manual shape", () => {
    const plot = gg(seriesRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .scales({
        ...scaleColorDiscrete({ range: ["#1f77b4", "#d62728"] }),
        ...scaleShapeManual({ domain: ["Control", "Treatment"], values: ["circle", "square"] }),
      })
      .guides({
        color: guideLegend({ position: "bottom", direction: "horizontal", title: "Study arm" }),
      });
    const legendSvg = extractLegendSvg(
      renderToSVGString({ ...plot.spec(), edition: 2 }, { width: 720, height: 360 }),
    );
    expect(legendSvg).toBe(
      '<g class="gg-legend gg-legend-color gg-legend-bottom gg-legend-horizontal" transform="translate(44,330)">' +
        '<text class="gg-legend-title" x="4" y="15.68" font-size="11" font-weight="bold" fill="var(--gg-ink, #262626)">Study arm</text>' +
        '<g class="gg-legend-key"><circle class="gg-shape-circle" cx="65.13" cy="12" r="5" fill="#1f77b4"/></g>' +
        '<text class="gg-legend-label" x="76.13" y="12" dy="0.32em" font-size="11.5" fill="var(--gg-ink, #262626)">Control</text>' +
        '<g class="gg-legend-key"><rect class="gg-shape-square" x="129.2" y="7" width="10" height="10" fill="#d62728"/></g>' +
        '<text class="gg-legend-label" x="145.2" y="12" dy="0.32em" font-size="11.5" fill="var(--gg-ink, #262626)">Treatment</text>' +
        "</g>",
    );
  });

  it("renders merged colored point-shape SVG snapshot for GeomSegment + GeomPoint dumbbell", () => {
    const connectors = [
      { metric: "Latency", before: 12, after: 8 },
      { metric: "Errors", before: 20, after: 11 },
    ];
    const endpoints = [
      { metric: "Latency", value: 12, period: "Before" },
      { metric: "Latency", value: 8, period: "After" },
      { metric: "Errors", value: 20, period: "Before" },
      { metric: "Errors", value: 11, period: "After" },
    ];
    const plot = gg(connectors, aes({ x: "before", y: "metric" }))
      .geomSegment({
        aes: aes({ x: "before", xend: "after", y: "metric", yend: "metric" }),
      })
      .geomPoint({
        data: endpoints,
        aes: aes({ x: "value", y: "metric", color: "period", shape: "period" }),
      })
      .scales({
        ...scaleColorDiscrete({ range: ["#2563eb", "#ea580c"] }),
        ...scaleShapeManual({ domain: ["Before", "After"], values: ["circle-open", "diamond"] }),
      })
      .guides({ color: guideLegend({ position: "bottom", title: "Period" }) });
    const legendSvg = extractLegendSvg(
      renderToSVGString({ ...plot.spec(), edition: 2 }, { width: 720, height: 360 }),
    );
    expect(legendSvg).toBe(
      '<g class="gg-legend gg-legend-color gg-legend-bottom gg-legend-horizontal" transform="translate(68,330)">' +
        '<text class="gg-legend-title" x="4" y="15.68" font-size="11" font-weight="bold" fill="var(--gg-ink, #262626)">Period</text>' +
        '<g class="gg-legend-key"><circle class="gg-shape-circle-open" cx="46.8" cy="12" r="5" fill="none" stroke="#2563eb" stroke-width="1.67"/></g>' +
        '<text class="gg-legend-label" x="57.8" y="12" dy="0.32em" font-size="11.5" fill="var(--gg-ink, #262626)">Before</text>' +
        '<g class="gg-legend-key"><path class="gg-shape-diamond" d="M112.68 5.75L117.68 12L112.68 18.25L107.68 12Z" fill="#ea580c"/></g>' +
        '<text class="gg-legend-label" x="123.68" y="12" dy="0.32em" font-size="11.5" fill="var(--gg-ink, #262626)">After</text>' +
        "</g>",
    );
  });

  it("renders composite key opacity once on the wrapper group and falls back to theme ink when paintless", () => {
    const legend: SceneDiscreteLegend = {
      type: "discrete",
      scale: "shape",
      aesthetics: ["shape", "linetype"],
      title: "Style",
      position: "right",
      direction: "vertical",
      x: 0,
      y: 0,
      width: 120,
      height: 60,
      swatchSize: 10,
      entries: [
        {
          value: "a",
          label: "A",
          color: "#999999",
          shape: "diamond",
          linetype: "dotted",
          alpha: 0.6,
          y: 18,
        },
      ],
    };
    const svg = renderLegend(legend, resolveTheme({ name: "light" }), "gg-ramp-test");
    expect(svg).toContain(
      '<g class="gg-legend-key" opacity="0.6">' +
        '<line x1="4" y1="30" x2="14" y2="30" stroke="var(--gg-ink, #333333)" stroke-width="1.5" stroke-dasharray="1 3"/>' +
        '<path class="gg-shape-diamond" d="M9 26.25L12 30L9 33.75L6 30Z" fill="var(--gg-ink, #333333)"/>' +
        "</g>",
    );
  });
});
