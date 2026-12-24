/** A spec can come from an untrusted source, so no value of it may add markup to the SVG text. */
import { describe, expect, it } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import type { SpecInput } from "@ggts-sh/spec";

import { renderToSVGString } from "../src/render-svg-full.ts";

const HOSTILE = '"/><img src=x onerror=alert(1)><rect fill="';

const chart = {
  data: { columns: { x: [1, 2, 3], y: [1, 2, 3], end: [2, 3, 4], cls: ["a", "b", "a"] } },
  aes: { x: "x", y: "y", color: "cls" },
  labs: { title: "Title", subtitle: "Subtitle", caption: "Caption" },
  layers: [{ geom: "line" }, { geom: "point" }],
  facet: { wrap: "cls" },
};

const segment = { geom: "segment", aes: { xend: "end", yend: "end" } };

const cases: [string, object][] = [
  ...[
    "ink",
    "paper",
    "panel",
    "grid",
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
  ].map((key): [string, object] => [`theme.${key}`, { theme: { [key]: HOSTILE } }]),
  ["params.shape", { layers: [{ geom: "point", params: { shape: HOSTILE } }] }],
  [
    "params.lineend of a segment",
    { layers: [{ ...segment, params: { lineend: HOSTILE } }], facet: undefined },
  ],
  [
    "params.lineend of a curve",
    { layers: [{ ...segment, geom: "curve", params: { lineend: HOSTILE } }], facet: undefined },
  ],
  [
    "params.anchor",
    { layers: [{ geom: "text", aes: { label: "cls" }, params: { anchor: HOSTILE } }] },
  ],
  ["guides.color.direction", { guides: { color: { type: "legend", direction: HOSTILE } } }],
];

describe("SVG text of a hostile spec", () => {
  it.each(cases)("escapes %s", (_name, override) => {
    const svg = renderToSVGString(fromAny<SpecInput>({ ...chart, ...override }), {
      width: 400,
      height: 300,
    });
    expect(svg).toStartWith("<svg ");
    expect(svg).not.toContain("<img");
  });
});
