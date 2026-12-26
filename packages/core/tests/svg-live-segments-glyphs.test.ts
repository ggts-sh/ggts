/** Core svg-live patcher regressions: segments path formatting, glyph batch alpha/clip/scope, rect paint collection. */
import { describe, expect, it, spyOn } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import type { GlyphsBatch, RectsBatch, Scene, SegmentsBatch } from "../src/scene.js";
import { collectPaintResources } from "../src/render-svg-scene.js";
import * as renderSvgMarks from "../src/render-svg-marks.js";
import { patchBatchGroup } from "../src/svg-live/patch-marks.js";
import { resolveTheme } from "../src/theme.js";

interface FakeEl {
  tagName: string;
  attrs: Map<string, string>;
  textContent: string;
  children: FakeEl[];
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  querySelectorAll(selector: string): FakeEl[];
}

function fakeEl(
  tagName: string,
  attrs: Record<string, string> = {},
  children: FakeEl[] = [],
  textContent = "",
): FakeEl {
  const map = new Map(Object.entries(attrs));
  return {
    tagName,
    attrs: map,
    textContent,
    children,
    getAttribute(name) {
      return map.get(name) ?? null;
    },
    setAttribute(name, value) {
      map.set(name, value);
    },
    removeAttribute(name) {
      map.delete(name);
    },
    querySelectorAll() {
      const out: FakeEl[] = [];
      const walk = (node: FakeEl) => {
        for (const child of node.children) {
          out.push(child);
          walk(child);
        }
      };
      walk(this);
      return out;
    },
  };
}

function tessellatedSegments(offsetY = 0): SegmentsBatch {
  return {
    kind: "segments",
    layerIndex: 0,
    panelIndex: 0,
    segments: Float32Array.from([0, 0, 10, 10, 20, 0, 30, 10]),
    rowIndex: Uint32Array.from([0, 1]),
    renderPositions: Float32Array.from([
      0,
      offsetY,
      5,
      5 + offsetY,
      10,
      10 + offsetY,
      20,
      0,
      25,
      5,
      30,
      10,
    ]),
    renderPathOffsets: Uint32Array.from([0, 3, 6]),
    stroke: "#111",
    linewidth: 1,
    alpha: 1,
  };
}

function boxedGlyphs(alpha: number, text = "ok"): GlyphsBatch {
  return {
    kind: "glyphs",
    layerIndex: 0,
    panelIndex: 0,
    positions: Float32Array.from([20, 30]),
    rowIndex: Uint32Array.from([0]),
    texts: [text],
    color: "#111",
    size: 12,
    anchor: "middle",
    alpha,
    boxFill: "#fff",
    boxStroke: "#111",
    boxPadding: 2,
    boxRadius: 2,
    boxWidths: Float32Array.from([24]),
    boxHeights: Float32Array.from([14]),
  };
}

describe("patchSegments tessellated path formatting", () => {
  it("skips pathData when tessellated positions are unchanged and formats once when changed", () => {
    const spy = spyOn(renderSvgMarks, "pathData");
    const theme = resolveTheme();
    const ctx = { theme, paintMode: "full" as const, idScope: "" };
    const prev = tessellatedSegments(0);
    const same = tessellatedSegments(0);
    const moved = tessellatedSegments(4);
    const path0 = fakeEl("path", { d: "M0 0L5 5L10 10", fill: "none", stroke: "#111" });
    const path1 = fakeEl("path", { d: "M20 0L25 5L30 10", fill: "none", stroke: "#111" });
    const group = fakeEl("g", {}, [path0, path1]);
    try {
      expect(patchBatchGroup(group as unknown as SVGGElement, prev, same, ctx)).toBe(true);
      expect(spy).toHaveBeenCalledTimes(0);

      expect(patchBatchGroup(group as unknown as SVGGElement, prev, moved, ctx)).toBe(true);
      // Only segment 0 changed; segment 0 is formatted once (not for both prev and next).
      expect(spy).toHaveBeenCalledTimes(1);
      expect(path0.getAttribute("d")).toBe("M0 4L5 9L10 14");
      expect(path1.getAttribute("d")).toBe("M20 0L25 5L30 10");
    } finally {
      spy.mockRestore();
    }
  });
});

describe("patchGlyphs boxed/repel forwarding and group alpha", () => {
  it("forwards paintMode, idScope, and clipPath to renderBatch and toggles group alpha in place", () => {
    const spy = spyOn(renderSvgMarks, "renderBatch");
    const theme = resolveTheme();
    const ctx = {
      theme,
      paintMode: "fallback" as const,
      idScope: "plot-a-",
      clipPath: "url(#plot-a-gg-clip-0)",
    };
    const prev = boxedGlyphs(1);
    const faded = boxedGlyphs(0.5);
    const rectEl = fakeEl("rect", {
      x: "8",
      y: "23",
      width: "24",
      height: "14",
      rx: "2",
      ry: "2",
      fill: "#fff",
      stroke: "#111",
      "stroke-width": "0.5",
    });
    const textEl = fakeEl("text", { x: "20", y: "30", dy: "0.32em", fill: "#111" }, [], "ok");
    const group = fakeEl(
      "g",
      {
        class: "gg-batch gg-glyphs",
        "data-layer": "0",
        "font-size": "12",
        "text-anchor": "middle",
        "clip-path": ctx.clipPath,
      },
      [rectEl, textEl],
    );
    try {
      expect(patchBatchGroup(group as unknown as SVGGElement, prev, faded, ctx)).toBe(true);
      expect(group.getAttribute("opacity")).toBe("0.5");
      expect(group.children[1]).toBe(textEl);
      expect(spy.mock.calls.length).toBeGreaterThanOrEqual(2);
      for (const call of spy.mock.calls) {
        expect(call[2]).toBe("fallback");
        expect(call[3]).toBe("plot-a-");
        expect(call[4]).toBe("url(#plot-a-gg-clip-0)");
      }
      expect(patchBatchGroup(group as unknown as SVGGElement, faded, prev, ctx)).toBe(true);
      expect(group.getAttribute("opacity")).toBeNull();
      expect(group.children[1]).toBe(textEl);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("collectPaintResources", () => {
  it("ignores fillPaint, strokePaint, and glow on rects batches", () => {
    const paint = {
      kind: "linear" as const,
      space: "mark" as const,
      x1: 0,
      y1: 0,
      x2: 1,
      y2: 0,
      cx: 0,
      cy: 0,
      r: 0,
      stops: [{ offset: 0, color: "#000", opacity: 1 }],
      fallback: "#000",
      id: "gg-paint-rect",
    };
    const rects = fromAny<RectsBatch>({
      kind: "rects",
      layerIndex: 0,
      panelIndex: 0,
      rects: Float32Array.from([0, 0, 10, 10]),
      rowIndex: Uint32Array.from([0]),
      fill: "#000",
      alpha: 1,
      fillPaint: paint,
      strokePaint: { ...paint, id: "gg-stroke-rect" },
      glow: { color: "#0af", radius: 4, opacity: 0.5, id: "gg-glow-rect" },
    });
    const scene = fromAny<Scene>({ batches: [rects] });
    expect(collectPaintResources(scene)).toEqual({ paints: [], glows: [] });
  });
});
