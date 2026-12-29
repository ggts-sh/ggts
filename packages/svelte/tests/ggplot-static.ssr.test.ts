import { describe, expect, it } from "vitest";

import { GGPlot, GGPlotStatic } from "../src/lib/index.js";
import StaticDeclarativeFixture from "./fixtures/StaticDeclarativeFixture.svelte";
import { renderSsrFixture } from "./helpers/ssr.js";

const rows = [
  { x: 1, y: 10, g: "a" },
  { x: 2, y: 20, g: "b" },
  { x: 3, y: 15, g: "a" },
];

function extractSvg(body: string): string {
  const match = /<svg\b[\s\S]*?<\/svg>/.exec(body);
  if (match === null) throw new Error(`Expected <svg> in SSR output:\n${body}`);
  return match[0]
    .replaceAll(/id="[^"]*-clip-(\d+)"/g, 'id="PLOT-clip-$1"')
    .replaceAll(/url\(#[^)]*-clip-(\d+)\)/g, "url(#PLOT-clip-$1)");
}

describe("GGPlotStatic (SSR)", () => {
  it("renders identical SVG output to GGPlot for a spec prop", () => {
    const spec = {
      data: { values: rows },
      aes: { x: "x", y: "y", color: "g" },
      layers: [{ geom: "point" as const }],
      theme: "minimal" as const,
      labs: { title: "Spec Title", x: "X", y: "Y" },
    };
    const full = renderSsrFixture(GGPlot, { spec, width: 480, height: 320 });
    const stat = renderSsrFixture(GGPlotStatic, { spec, width: 480, height: 320 });
    expect(extractSvg(stat.body)).toBe(extractSvg(full.body));
    expect(stat.body).toContain('data-gg-ready="false"');
    expect(stat.body).toContain("--gg-theme-interactionInk:");
    expect(stat.body).not.toContain("gg-capture");
    expect(stat.body).not.toContain("gg-tooltip");
    expect(stat.body).not.toContain("gg-legend-targets");
  });

  it("renders identical SVG output to GGPlot for declarative grammar children", () => {
    const full = renderSsrFixture(StaticDeclarativeFixture, { Plot: GGPlot, data: rows });
    const stat = renderSsrFixture(StaticDeclarativeFixture, { Plot: GGPlotStatic, data: rows });
    expect(extractSvg(stat.body)).toBe(extractSvg(full.body));
  });

  it("supports CoordFlip, FacetWrap, and ariaLabel children and props", () => {
    const full = renderSsrFixture(StaticDeclarativeFixture, {
      Plot: GGPlot,
      data: rows,
      flipped: true,
      faceted: true,
      ariaLabel: "Custom static label",
    });
    const stat = renderSsrFixture(StaticDeclarativeFixture, {
      Plot: GGPlotStatic,
      data: rows,
      flipped: true,
      faceted: true,
      ariaLabel: "Custom static label",
    });
    expect(extractSvg(stat.body)).toBe(extractSvg(full.body));
    expect(stat.body).toContain('aria-label="Custom static label"');
  });

  it("accepts theme, labs, and edition props directly", () => {
    const stat = renderSsrFixture(GGPlotStatic, {
      data: rows,
      aes: { x: "x", y: "y", color: "g" },
      layers: [{ geom: "point" }],
      theme: "classic",
      labs: { title: "Prop Labs Title", x: "Time" },
      edition: 1,
      width: 480,
      height: 320,
    });
    const full = renderSsrFixture(GGPlot, {
      spec: {
        data: { values: rows },
        aes: { x: "x", y: "y", color: "g" },
        layers: [{ geom: "point" }],
        theme: "classic",
        labs: { title: "Prop Labs Title", x: "Time" },
        edition: 1,
      },
      width: 480,
      height: 320,
    });
    expect(extractSvg(stat.body)).toBe(extractSvg(full.body));
  });
});
