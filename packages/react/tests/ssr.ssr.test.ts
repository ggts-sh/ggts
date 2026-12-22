import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

import {
  createPlotInteraction,
  GGPlot,
  GeomHline,
  GeomLine,
  GeomPoint,
  GeomRule,
  GeomText,
  GeomVline,
  registerManual,
} from "../src/index.js";

const rows = [
  { x: 1, y: 10, label: "A" },
  { x: 2, y: 20, label: "B" },
];

describe("SSR children-first registration", () => {
  it("renderToString of a children plot produces a plot root", () => {
    const html = renderToString(
      createElement(
        GGPlot,
        { data: rows, aes: { x: "x", y: "y" }, width: 480, height: 320 },
        createElement(GeomPoint, null),
      ),
    );
    expect(html).toContain("gg-plot-root");
  });

  it("forwards text halo params into SSR SVG", () => {
    const html = renderToString(
      createElement(
        GGPlot,
        { data: rows, aes: { x: "x", y: "y", label: "label" }, width: 480, height: 320 },
        createElement(GeomText, { halo: true, haloWidth: 4, haloColor: "#f8fafc" }),
      ),
    );
    expect(html).toContain('paint-order="stroke"');
    expect(html).toContain('stroke-linejoin="round"');
    expect(html).toContain('stroke="#f8fafc"');
    expect(html).toContain('stroke-width="4"');
  });

  it("renders rule labels and halos through all annotation components", () => {
    const html = renderToString(
      createElement(
        GGPlot,
        { data: rows, aes: { x: "x", y: "y" }, width: 480, height: 320 },
        createElement(GeomPoint, null),
        createElement(GeomRule, { yintercept: 15, label: "Rule label" }),
        createElement(GeomHline, { yintercept: 20, label: "Horizontal label", halo: "#f8fafc" }),
        createElement(GeomVline, { xintercept: 2, label: "Vertical label" }),
      ),
    );
    expect(html).toContain("Rule label");
    expect(html).toContain("Horizontal label");
    expect(html).toContain("Vertical label");
    expect(html).toContain('stroke="#f8fafc"');
    expect(html).toContain('paint-order="stroke"');
  });

  it("renders repelled endpoint labels and leaders", () => {
    registerManual();
    const data = [
      { year: 2023, value: 10, series: "Alpha series" },
      { year: 2024, value: 10.1, series: "Alpha series" },
      { year: 2023, value: 10.04, series: "Beta series" },
      { year: 2024, value: 10.095, series: "Beta series" },
    ];
    const html = renderToString(
      createElement(
        GGPlot,
        { data, aes: { x: "year", y: "value", color: "series" }, width: 480, height: 240 },
        createElement(GeomLine, null),
        createElement(GeomText, {
          stat: "manual",
          fun: "last",
          aes: { label: "series" },
          position: "repel",
          positionParams: { leader: true },
          anchor: "start",
          dx: 6,
        }),
      ),
    );

    expect(html).toContain('class="gg-repel-leader"');
    expect(html).toMatch(/<g class="gg-batch gg-paths"[^>]*clip-path="url\(#/);
    expect(html).not.toMatch(/<g class="gg-batch gg-glyphs"[^>]*clip-path=/);
  });

  it("throws pipeline and interaction validation errors synchronously during SSR", () => {
    expect(() =>
      renderToString(
        createElement(
          GGPlot,
          { data: rows, width: 480, height: 320 },
          createElement(GeomPoint, { aes: { x: "missing", y: "y" } }),
        ),
      ),
    ).toThrow(/Unknown field "missing"/);

    expect(() =>
      renderToString(
        createElement(
          GGPlot,
          {
            data: rows,
            aes: { x: "x", y: "y" },
            width: 480,
            height: 320,
            zoom: true,
            interaction: createPlotInteraction(),
            interactionScope: { keys: "plot" },
          },
          createElement(GeomPoint, null),
        ),
      ),
    ).toThrow(/Controlled x zoom requires interactionScope\.x/);
  });
});
