/**
 * Isolated SSR test: React <FacetWrap> self-registers facets without host-init.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { registerBasicPoints } from "@ggts-sh/core";

import { FacetWrap } from "../src/facets.js";
import { GeomPoint } from "../src/geoms/GeomPoint.js";
import { GGPlot } from "../src/GGPlot.js";

describe("React facet component self-registration (SSR)", () => {
  it("<FacetWrap> renders faceted panels without host-init or registerFacets()", () => {
    registerBasicPoints();
    const html = renderToString(
      createElement(
        GGPlot,
        {
          data: [
            { x: 1, y: 2, g: "a" },
            { x: 2, y: 3, g: "b" },
          ],
          aes: { x: "x", y: "y" },
          width: 320,
          height: 220,
        },
        createElement(GeomPoint),
        createElement(FacetWrap, { field: "g" }),
      ),
    );
    expect(html).toContain("gg-strip");
    expect(html).toContain("<circle");
  });
});
