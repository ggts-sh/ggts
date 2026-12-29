/**
 * Lean entry (`@ggts-sh/svelte/lean`): GGPlotStatic without default registration.
 */
import { describe, expect, it } from "vitest";

import { GGPlotStatic, registerBasicPoints, registerDefaultOrdinalColor } from "../src/lib/lean.js";
import { renderSsrFixture } from "./helpers/ssr.js";

const props = {
  data: [
    { x: 1, y: 10, g: "a" },
    { x: 2, y: 20, g: "b" },
    { x: 3, y: 15, g: "a" },
  ],
  aes: { x: "x", y: "y", color: "g" },
  layers: [{ geom: "point" as const }],
  width: 480,
  height: 320,
};

describe("GGPlotStatic lean entry", () => {
  it("does not register basic geoms on import", () => {
    expect(() => renderSsrFixture(GGPlotStatic, props)).toThrow(
      /Color scale type "ordinal" is not registered.*registerOrdinalColor\(\)/s,
    );
    expect(() => renderSsrFixture(GGPlotStatic, { ...props, aes: { x: "x", y: "y" } })).toThrow(
      /Geom "point" is not registered.*registerBasicPoints\(\)/s,
    );
  });

  it("renders once the app registers what the chart uses", () => {
    registerBasicPoints();
    registerDefaultOrdinalColor();
    const fixture = renderSsrFixture(GGPlotStatic, props);
    expect(fixture.body).toContain("<circle");
    expect(fixture.body).toContain("gg-legend");
  });
});
