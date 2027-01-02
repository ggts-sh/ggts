/**
 * Isolated SSR test: React <CoordTransform> self-registers coord-transform without host-init.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { registerBasicPoints } from "@ggts-sh/core";

import { CoordTransform } from "../src/coord-transform.js";
import { GeomPoint } from "../src/geoms/GeomPoint.js";
import { GGPlot } from "../src/GGPlot.js";

const data = [
  { x: 1, y: 10 },
  { x: 10, y: 20 },
  { x: 100, y: 30 },
];

function circleCx(html: string): number[] {
  return [...html.matchAll(/<circle\b[^>]*\bcx="([^"]+)"/g)].map((m) => Number(m[1]));
}

describe("React coord-transform component self-registration (SSR)", () => {
  it("<CoordTransform> renders log10-projected positions without host-init or registerCoordTransform()", () => {
    registerBasicPoints();
    const html = renderToString(
      createElement(
        GGPlot,
        { data, aes: { x: "x", y: "y" }, width: 320, height: 220 },
        createElement(GeomPoint),
        createElement(CoordTransform, { x: { transform: "log10" } }),
      ),
    );
    expect(html).toContain("gg-plot-root");
    const cx = circleCx(html);
    expect(cx).toHaveLength(3);
    const ratio = (cx[1]! - cx[0]!) / (cx[2]! - cx[0]!);
    expect(ratio).toBeCloseTo(0.5, 2);
  });
});
