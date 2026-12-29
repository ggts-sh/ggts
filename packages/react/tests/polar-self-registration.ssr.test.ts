/**
 * Isolated SSR test: React <CoordPolar> and <CoordRadial> self-register polar without host-init.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { registerBasicBars } from "@ggts-sh/core";

import { CoordPolar, CoordRadial } from "../src/coord-polar.js";
import { GeomCol } from "../src/geoms/GeomCol.js";
import { GGPlot } from "../src/GGPlot.js";

const data = [
  { k: "a", v: 10 },
  { k: "b", v: 20 },
];

describe("React polar component self-registration (SSR)", () => {
  it("<CoordPolar> renders polar sector paths without host-init or registerPolar()", () => {
    registerBasicBars();
    const html = renderToString(
      createElement(
        GGPlot,
        { data, aes: { x: "k", y: "v" }, width: 320, height: 220 },
        createElement(GeomCol),
        createElement(CoordPolar),
      ),
    );
    expect(html).toContain("gg-plot-root");
    expect(html).toContain("<path");
  });

  it("<CoordRadial> renders radial sector paths without host-init or registerPolar()", () => {
    registerBasicBars();
    const html = renderToString(
      createElement(
        GGPlot,
        { data, aes: { x: "k", y: "v" }, width: 320, height: 220 },
        createElement(GeomCol),
        createElement(CoordRadial, { innerRadius: 0.4 }),
      ),
    );
    expect(html).toContain("gg-plot-root");
    expect(html).toContain("<path");
  });
});
