import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

import { createPlotInteraction, GGPlot, GeomPoint, GeomText } from "../src/index.js";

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
