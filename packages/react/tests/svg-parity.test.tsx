/** React SVG parity against static SVG and core live SVG: gradients, glows, px(), escaping, and focus order. */
import { renderToString } from "react-dom/server";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderToSVGString, runPipeline, type Scene } from "@ggts-sh/core";
import { mountSceneSvg } from "@ggts-sh/core/svg-live";
import {
  aes,
  fillPaintLinear,
  fillPaintRadial,
  gg,
  glow,
  strokePaintLinear,
  type SpecInput,
} from "@ggts-sh/spec";

import { GGPlot, GeomPoint, GuideLegend } from "../src/index.js";

afterEach(cleanup);

const SIZE = { width: 320, height: 200 } as const;

function normalizeScope(value: string | null, scope: string): string | null {
  if (value === null) return null;
  return scope === "" ? value : value.replaceAll(scope, "");
}

function parseStaticSvg(spec: SpecInput): SVGSVGElement {
  const doc = new DOMParser().parseFromString(renderToSVGString(spec, SIZE), "image/svg+xml");
  return doc.documentElement as unknown as SVGSVGElement;
}

function liveElement(scene: Scene, idPrefix: string): SVGSVGElement {
  const host = document.createElement("div");
  const handle = mountSceneSvg(host, scene, { idPrefix });
  const clone = handle.svg.cloneNode(true) as SVGSVGElement;
  handle.destroy();
  return clone;
}

const ribbonSpec: SpecInput = gg(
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

const multiMarkSpec: SpecInput = gg(
  {
    x: [1.123, 2.345],
    y: [2.234, 3.456],
    xend: [2.789, 3.123],
    yend: [4.567, 5.234],
    lbl: [`x < y > z & "q"`, "ok"],
  },
  aes({ x: "x", y: "y" }),
)
  .geomRibbon({
    aes: { ymin: "y", ymax: "yend" },
    fillPaint: fillPaintRadial({
      cx: 0.5,
      cy: 0.5,
      r: 0.5,
      stops: [
        { offset: 0, color: "#ff0000" },
        { offset: 1, color: "#0000ff" },
      ],
      fallback: "#880088",
    }),
  })
  .geomSegment({ aes: { xend: "xend", yend: "yend" }, linewidth: 1.346 })
  .geomCol({ alpha: 0.666 })
  .geomPoint({ size: 3.456, shape: "diamond" })
  .geomText({ aes: { label: "lbl" }, size: 11.456 })
  .spec();

describe("React SVG rendering parity (#2304)", () => {
  it.each([
    ["linear ribbon + stroke + glow", ribbonSpec],
    ["radial ribbon + segment + rect + point + text", multiMarkSpec],
  ])("matches core static SVG and live SVG for %s", (_name, spec) => {
    const model = runPipeline(spec, SIZE);
    const { container } = render(<GGPlot spec={spec} width={SIZE.width} height={SIZE.height} />);
    const svg = container.querySelector("svg.gg-plot")!;
    const scope = svg.querySelector("defs clipPath")!.id.replace(/gg-clip-\d+$/, "");
    const staticSvg = parseStaticSvg(spec);
    const live = liveElement(model.scene, scope.slice(0, -1));

    const batchAttrs = [
      "d",
      "x",
      "y",
      "x1",
      "y1",
      "x2",
      "y2",
      "width",
      "height",
      "stroke-width",
      "filter",
      "fill",
      "stroke",
      "opacity",
      "fill-opacity",
      "stroke-opacity",
      "font-size",
    ] as const;
    const reactBatches = [...svg.querySelectorAll("g.gg-batch")];
    const staticBatches = [...staticSvg.querySelectorAll("g.gg-batch")];
    const liveBatches = [...live.querySelectorAll("g.gg-batch")];
    expect(reactBatches).toHaveLength(staticBatches.length);
    expect(reactBatches).toHaveLength(liveBatches.length);

    for (const [i, reactBatch] of reactBatches.entries()) {
      expect(normalizeScope(reactBatch.getAttribute("filter"), scope)).toBe(
        normalizeScope(staticBatches[i].getAttribute("filter"), ""),
      );
      expect(normalizeScope(reactBatch.getAttribute("opacity"), scope)).toBe(
        normalizeScope(staticBatches[i].getAttribute("opacity"), ""),
      );
      const reactMarks = [...reactBatch.children];
      const staticMarks = [...staticBatches[i].children];
      const liveMarks = [...liveBatches[i].children];
      expect(reactMarks).toHaveLength(staticMarks.length);
      for (const [j, reactMark] of reactMarks.entries()) {
        for (const attr of batchAttrs) {
          expect(normalizeScope(reactMark.getAttribute(attr), scope), `b${i} m${j} ${attr}`).toBe(
            normalizeScope(staticMarks[j].getAttribute(attr), ""),
          );
          expect(normalizeScope(reactMark.getAttribute(attr), scope), `b${i} m${j} ${attr}`).toBe(
            normalizeScope(liveMarks[j].getAttribute(attr), scope),
          );
        }
      }
    }
    model.dispose();
  });

  it("escapes XML special characters in SSR HTML output", () => {
    const html = renderToString(
      <GGPlot spec={ribbonSpec} width={SIZE.width} height={SIZE.height} />,
    );
    expect(html).toContain("a &lt; b &gt; c &amp; &quot;d&quot;");
  });

  it("raises focused marks and rounds opacity * interactionMuted", () => {
    const rows = [
      { id: "a", x: 1, y: 10, g: "A" },
      { id: "b", x: 2, y: 20, g: "B" },
    ];
    const { container, getByRole } = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y", color: "g" }} width={320} height={200}>
        <GeomPoint alpha={0.7} />
        <GuideLegend channel="color" focus />
      </GGPlot>,
    );
    const firstBtn = getByRole("button", { name: /A \(.*legend\)/ });
    act(() => {
      fireEvent.click(firstBtn);
    });
    const circles = [...container.querySelectorAll<SVGCircleElement>(".gg-points circle")];
    expect(circles.map((el) => el.dataset["ggFocused"])).toEqual(["false", "true"]);
    expect(circles[0].getAttribute("opacity")).toBe("0.36");
    expect(circles[1].getAttribute("opacity")).toBeNull();
  });
});
