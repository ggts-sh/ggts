import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  CoordFlip,
  FacetWrap,
  GGPlot,
  GGPlotStatic,
  GeomPoint,
  Labs,
  ScaleXContinuous,
  ThemeMinimal,
} from "../src/index.js";

const rows = [
  { x: 1, y: 10, g: "a" },
  { x: 2, y: 20, g: "b" },
  { x: 3, y: 15, g: "a" },
];

function extractSvg(html: string): string {
  const match = /<svg\b[\s\S]*?<\/svg>/.exec(html);
  if (match === null) throw new Error(`Expected <svg> in SSR output:\n${html}`);
  return match[0]
    .replaceAll(/id="[^"]*-clip-(\d+)"/g, 'id="PLOT-clip-$1"')
    .replaceAll(/url\(#[^)]*-clip-(\d+)\)/g, "url(#PLOT-clip-$1)");
}

describe("GGPlotStatic (React SSR)", () => {
  it("renders identical SVG output to GGPlot for a spec prop", () => {
    const spec = {
      data: { values: rows },
      aes: { x: "x", y: "y", color: "g" },
      layers: [{ geom: "point" as const }],
      theme: "minimal" as const,
      labs: { title: "Spec Title", x: "X", y: "Y" },
    };
    const full = renderToString(createElement(GGPlot, { spec, width: 480, height: 320 }));
    const stat = renderToString(createElement(GGPlotStatic, { spec, width: 480, height: 320 }));
    expect(extractSvg(stat)).toBe(extractSvg(full));
    expect(stat).toContain('data-gg-ready="false"');
    expect(stat).toContain("--gg-theme-interactionInk:");
    expect(stat).not.toContain("gg-capture");
    expect(stat).not.toContain("gg-tooltip");
    expect(stat).not.toContain("gg-legend-chrome");
  });

  it("renders identical SVG output to GGPlot for declarative grammar children", () => {
    const children = [
      createElement(GeomPoint, { key: "pt", size: 3 }),
      createElement(ScaleXContinuous, { key: "sx", name: "X axis" }),
      createElement(Labs, {
        key: "labs",
        title: "Declarative Title",
        subtitle: "Sub",
        caption: "Cap",
        y: "Y axis",
      }),
      createElement(ThemeMinimal, { key: "theme" }),
    ];
    const full = renderToString(
      createElement(
        GGPlot,
        { data: rows, aes: { x: "x", y: "y", color: "g" }, width: 480, height: 320 },
        ...children,
      ),
    );
    const stat = renderToString(
      createElement(
        GGPlotStatic,
        { data: rows, aes: { x: "x", y: "y", color: "g" }, width: 480, height: 320 },
        ...children,
      ),
    );
    expect(extractSvg(stat)).toBe(extractSvg(full));
  });

  it("supports CoordFlip, FacetWrap, and ariaLabel", () => {
    const children = [
      createElement(GeomPoint, { key: "pt" }),
      createElement(CoordFlip, { key: "coord" }),
      createElement(FacetWrap, { key: "facet", field: "g" }),
    ];
    const full = renderToString(
      createElement(
        GGPlot,
        {
          data: rows,
          aes: { x: "x", y: "y", color: "g" },
          width: 480,
          height: 320,
          ariaLabel: "Custom static label",
        },
        ...children,
      ),
    );
    const stat = renderToString(
      createElement(
        GGPlotStatic,
        {
          data: rows,
          aes: { x: "x", y: "y", color: "g" },
          width: 480,
          height: 320,
          ariaLabel: "Custom static label",
        },
        ...children,
      ),
    );
    expect(extractSvg(stat)).toBe(extractSvg(full));
    expect(stat).toContain('aria-label="Custom static label"');
  });

  it("accepts theme, labs, and edition props directly", () => {
    const stat = renderToString(
      createElement(GGPlotStatic, {
        data: rows,
        aes: { x: "x", y: "y", color: "g" },
        layers: [{ geom: "point" }],
        theme: "classic",
        labs: { title: "Prop Labs Title", x: "Time" },
        edition: 1,
        width: 480,
        height: 320,
      }),
    );
    const full = renderToString(
      createElement(GGPlot, {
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
      }),
    );
    expect(extractSvg(stat)).toBe(extractSvg(full));
  });
});
