/**
 * SSR parity for React coordinate components (<Coord>, <CoordCartesian>, <CoordEqual>, <CoordTransform>).
 */
import { createElement, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  Coord,
  CoordCartesian,
  CoordEqual,
  CoordFixed,
  CoordFlip,
  CoordTransform,
  GGPlot,
  GeomPoint,
} from "../src/index.js";

const data = [
  { x: 1, y: 10 },
  { x: 10, y: 20 },
  { x: 100, y: 30 },
];

function stripPlotIds(html: string): string {
  return html
    .replaceAll(/id="[^"]*-clip-(\d+)"/g, 'id="PLOT-clip-$1"')
    .replaceAll(/url\(#[^)]*-clip-(\d+)\)/g, "url(#PLOT-clip-$1)")
    .replaceAll(/data-gg-id="[^"]*"/g, 'data-gg-id="PLOT"');
}

function renderPlot(...children: ReactNode[]): string {
  return stripPlotIds(
    renderToString(
      createElement(
        GGPlot,
        { data, aes: { x: "x", y: "y" }, width: 320, height: 220 },
        createElement(GeomPoint, { key: "pt" }),
        ...children,
      ),
    ),
  );
}

describe("React coordinate components (SSR)", () => {
  it("<CoordCartesian> matches default Cartesian and replaces an earlier <CoordFlip>", () => {
    const baseline = renderPlot();
    const flipped = renderPlot(createElement(CoordFlip, { key: "flip" }));
    expect(flipped).not.toBe(baseline);
    expect(renderPlot(createElement(CoordCartesian, { key: "cart" }))).toBe(baseline);
    expect(
      renderPlot(
        createElement(CoordFlip, { key: "flip" }),
        createElement(CoordCartesian, { key: "cart" }),
      ),
    ).toBe(baseline);
  });

  it("<CoordEqual> matches <CoordFixed>", () => {
    expect(renderPlot(createElement(CoordEqual, { key: "eq", ratio: 2 }))).toBe(
      renderPlot(createElement(CoordFixed, { key: "fx", ratio: 2 })),
    );
  });

  it("<CoordTransform> matches <Coord value={{ type: 'transform', ... }}>", () => {
    const viaShell = renderPlot(
      createElement(CoordTransform, { key: "tr", x: { transform: "log10" } }),
    );
    const viaCoord = renderPlot(
      createElement(Coord, {
        key: "tr",
        value: { type: "transform", x: { transform: "log10" } },
      }),
    );
    expect(viaShell).toBe(viaCoord);
    expect(viaShell).not.toBe(renderPlot());
  });
});
