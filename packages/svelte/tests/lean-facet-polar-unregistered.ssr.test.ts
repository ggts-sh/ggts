/**
 * Isolated SSR test: GGPlot without importing FacetWrap, CoordPolar,
 * CoordTransform, or host-init throws clear errors naming registerFacets, registerCoordTransform,
 * and registerPolar. Imports GGPlot.svelte without lean.ts because unbundled
 * Vitest evaluates every re-export of lean.ts (Vite tree-shakes unused re-exports).
 */
import { describe, expect, it } from "vitest";
import { registerBasicPoints } from "@ggts-sh/core";

import GGPlot from "../src/lib/GGPlot.svelte";
import { renderSsrFixture } from "./helpers/ssr.js";

describe("lean entry unregistered facet, coordTransform, and polar", () => {
  it("throws errors naming registerFacets, registerCoordTransform, and registerPolar", () => {
    registerBasicPoints();
    const baseSpec = {
      data: {
        values: [
          { x: 1, y: 2, g: "a" },
          { x: 10, y: 20, g: "b" },
        ],
      },
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" as const }],
    };

    expect(() =>
      renderSsrFixture(GGPlot, {
        spec: { ...baseSpec, facet: { wrap: "g" } },
        width: 320,
        height: 220,
      }),
    ).toThrow(/Facet layout is not registered.*registerFacets\(\)/s);

    expect(() =>
      renderSsrFixture(GGPlot, {
        spec: { ...baseSpec, coord: { type: "transform", x: { transform: "log10" } } },
        width: 320,
        height: 220,
      }),
    ).toThrow(/Coordinate transform projection is not registered.*registerCoordTransform\(\)/s);

    expect(() =>
      renderSsrFixture(GGPlot, {
        spec: { ...baseSpec, coord: { type: "radial" } },
        width: 320,
        height: 220,
      }),
    ).toThrow(/Polar\/radial coordinates are not registered.*registerPolar\(\)/s);
  });
});
