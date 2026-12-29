/**
 * Lean entry (`@ggts-sh/react/lean`): GGPlotStatic without default registration.
 */
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GGPlotStatic, registerBasicPoints, registerDefaultOrdinalColor } from "../src/lean.js";

const props = {
  data: [
    { x: 1, y: 10, g: "a" },
    { x: 2, y: 20, g: "b" },
  ],
  aes: { x: "x", y: "y", color: "g" },
  layers: [{ geom: "point" as const }],
  width: 480,
  height: 320,
};

describe("GGPlotStatic lean entry", () => {
  it("does not register basic geoms on import", () => {
    expect(() => renderToString(createElement(GGPlotStatic, props))).toThrow(
      /Color scale type "ordinal" is not registered.*registerOrdinalColor\(\)/s,
    );
    expect(() =>
      renderToString(createElement(GGPlotStatic, { ...props, aes: { x: "x", y: "y" } })),
    ).toThrow(/Geom "point" is not registered.*registerBasicPoints\(\)/s);
  });

  it("renders once the app registers what the chart uses", () => {
    registerBasicPoints();
    registerDefaultOrdinalColor();
    const html = renderToString(createElement(GGPlotStatic, props));
    expect(html).toContain("gg-plot-root");
    expect(html).toContain("<circle");
  });
});
