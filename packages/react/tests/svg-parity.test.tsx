/** React SVG parity: gradients, glows, px() rounding, XML escaping, and focus-order raising. */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { aes, fillPaintLinear, gg, glow, strokePaintLinear } from "@ggts-sh/spec";

import { GGPlot } from "../src/index.js";

afterEach(cleanup);

describe("React SVG rendering parity (#2304)", () => {
  it("emits namespaced gradients, glow filters, px() formatting, and escaped XML text", () => {
    const spec = gg(
      { x: [1, 2, 3], lo: [1.111, 2.222, 1.555], hi: [3.333, 4.444, 3.666] },
      aes({ x: "x", ymin: "lo", ymax: "hi" }),
    )
      .geomRibbon({
        alpha: 0.777,
        outline: "both",
        fillPaint: fillPaintLinear({
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 1,
          stops: [
            { offset: 0, color: "#1f77b4" },
            { offset: 1, color: "#ff7f0e" },
          ],
          fallback: "#1f77b4",
        }),
        strokePaint: strokePaintLinear({
          x1: 0,
          y1: 0,
          x2: 1,
          y2: 0,
          space: "panel",
          stops: [
            { offset: 0, color: "#111111" },
            { offset: 1, color: "#eeeeee" },
          ],
          fallback: "#111111",
        }),
        glow: glow({ color: "#00aaff", radius: 6, opacity: 0.4 }),
      })
      .labs({ title: `a < b > c & "d"` })
      .spec();

    const { container } = render(<GGPlot spec={spec} width={320} height={200} />);
    const svg = container.querySelector("svg.gg-plot")!;
    const defs = svg.querySelector(":scope > defs")!;
    expect(defs.querySelectorAll("linearGradient").length).toBeGreaterThanOrEqual(2);
    expect(defs.querySelectorAll("filter")).toHaveLength(1);
    expect(svg.querySelector("g.gg-areas")?.getAttribute("opacity")).toBe("0.78");
    expect(svg.querySelector("g.gg-areas")?.getAttribute("filter")).toMatch(/^url\(#/);
    expect(svg.querySelector("g.gg-areas path")?.getAttribute("fill")).toMatch(/^url\(#/);
    expect(svg.querySelector("title")?.textContent).toBe(`a < b > c & "d"`);
  });
});
