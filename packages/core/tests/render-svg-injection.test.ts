/** A spec can come from an untrusted source, so no value of it may add markup to the SVG text. */
import { describe, expect, it } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import type { SpecInput } from "@ggts-sh/spec";

import { runPipeline } from "../src/pipeline/run-pipeline-full.ts";
import { renderToSVGString } from "../src/render-svg-full.ts";
import { sceneChromeSVG } from "../src/render-svg.ts";

const HOSTILE = '"/><img src=x onerror=alert(1)><rect fill="';
const SIZE = { width: 400, height: 300 };

const theme = Object.fromEntries(
  [
    "ink",
    "paper",
    "panel",
    "grid",
    "accent",
    "axisText",
    "axisLine",
    "subtitleColor",
    "stripFill",
    "stripText",
    "fontFamily",
    "fontWeight",
    "titleWeight",
    "subtitleWeight",
    "axisTitleWeight",
    "stripWeight",
    "gridDasharray",
  ].map((key) => [key, "4"]),
);
const data = {
  columns: { x: [1, 2, 3], y: [1, 2, 3], end: [2, 3, 4], cls: ["a", "b", "a"], c: ["d", "d", "e"] },
};
const xy = { x: "x", y: "y" };
/** A new object each time, because each value is changed alone. */
const color = () => ({ value: "#112233" });
const paint = () => ({
  type: "linear",
  x1: 0,
  y1: 0,
  x2: 0,
  y2: 1,
  stops: [
    { offset: 0, color: "#112233", opacity: 0.5 },
    { offset: 1, color: "#445566" },
  ],
  fallback: "#112233",
});
const segment = () => ({ ...xy, xend: "end", yend: "end", color: color() });

const charts: Record<string, object> = {
  "theme, facets, and labels": {
    theme,
    aes: { ...xy, color: "cls" },
    labs: { title: "Title", subtitle: "Subtitle", caption: "Caption" },
    layers: [{ geom: "line" }, { geom: "point", params: { shape: "square" } }],
    facet: { wrap: "cls" },
    guides: { color: { type: "legend", direction: "horizontal", position: "bottom" } },
  },
  "legend with shapes and lines": {
    aes: { ...xy, color: "cls" },
    layers: [
      { geom: "line", aes: { linetype: "cls" } },
      { geom: "point", aes: { shape: "cls" } },
    ],
    scales: {
      shape: { type: "manual", domain: ["a", "b"], range: ["square", "circle"] },
      linetype: { type: "manual", domain: ["a", "b"], range: ["dashed", "solid"] },
    },
  },
  "legend with steps": {
    aes: { ...xy, color: "y" },
    layers: [{ geom: "point" }],
    scales: { color: { type: "binned" } },
  },
  "legend with a ramp": {
    aes: { ...xy, color: "y" },
    layers: [{ geom: "point" }],
    coord: { type: "fixed", ratio: 0.1 },
  },
  "rotated labels": {
    aes: { x: "cls", y: "y" },
    layers: [{ geom: "col", aes: { fill: color() } }],
    scales: { x: { type: "band", guide: { mode: "rotate", angle: -45 } } },
  },
  "constant colors": {
    aes: xy,
    layers: [
      { geom: "point", aes: { color: color() } },
      { geom: "line", aes: { color: color() } },
      { geom: "segment", aes: segment(), params: { lineend: "round" } },
      { geom: "curve", aes: segment(), params: { lineend: "round" } },
      { geom: "text", aes: { label: "cls", color: color() }, params: { anchor: "end" } },
      { geom: "label", aes: { label: "cls", color: color(), fill: color() } },
    ],
  },
  "gradients and glow": {
    aes: { x: "x", ymin: "y", ymax: "end" },
    layers: [
      {
        geom: "ribbon",
        aes: { fill: color(), color: color() },
        params: {
          fillPaint: paint(),
          strokePaint: { ...paint(), type: "radial", cx: 0.5, cy: 0.5, r: 0.5 },
          glow: { color: "#112233", radius: 6, opacity: 0.4 },
        },
      },
    ],
  },
};

type Node = Record<string, unknown>;

/** Paths of the values for which `render` gives new markup when the value is hostile. */
function unsafePaths(root: Node, render: () => string): string[] {
  const unsafe = new Set<string>();
  const seen = new Set<unknown>();
  const visit = (node: Node, path: string): void => {
    if (seen.has(node) || ArrayBuffer.isView(node)) return;
    seen.add(node);
    for (const [key, value] of Object.entries(node)) {
      const at = `${path}/${key}`;
      if (typeof value === "object" && value !== null) visit(fromAny<Node>(value), at);
      if (typeof value !== "string" && typeof value !== "number") continue;
      node[key] = HOSTILE;
      try {
        if (render().includes("<img")) unsafe.add(at);
      } catch {
        // A chart that does not render is safe.
      }
      node[key] = value;
    }
  };
  visit(root, "");
  return [...unsafe];
}

describe.each(Object.entries(charts))("SVG text of a hostile spec: %s", (_name, chart) => {
  const spec = () => fromAny<SpecInput>(structuredClone({ data, ...chart }));

  it("escapes each value of the spec", () => {
    const hostile = spec();
    const svg = () => renderToSVGString(hostile, SIZE);
    expect(svg()).toStartWith("<svg ");
    expect(unsafePaths(fromAny<Node>(hostile), svg)).toEqual([]);
  });

  it("escapes each value of the scene in the axes and legends", () => {
    const scene = structuredClone(runPipeline(spec(), SIZE).scene);
    const chrome = () => JSON.stringify(sceneChromeSVG(scene, "full", ""));
    expect(unsafePaths(fromAny<Node>(scene), chrome)).toEqual([]);
  });
});
