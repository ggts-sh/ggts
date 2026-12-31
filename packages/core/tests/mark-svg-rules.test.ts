/** Pure SVG mark-attribute rules shared by static SVG, svg-live, and Svelte. */
import { describe, expect, it } from "bun:test";
import { fromPartial } from "@total-typescript/shoehorn";

import {
  batchGlowFilter,
  batchKindClass,
  dashString,
  formatFocusOpacity,
} from "../src/mark-svg-rules.js";
import { collectPaintResources } from "../src/render-svg-chrome.js";
import { escapeXML, px } from "../src/render-svg-format.js";
import {
  labelBoxOrigin,
  paintFill,
  paintStroke,
  paintsGlyphBoxes,
} from "../src/render-svg-mark-helpers.js";
import { paintDefsSvg } from "../src/mark-paint.js";
import {
  type GlyphsBatch,
  type PathsBatch,
  type PointsBatch,
  type RectsBatch,
  type SegmentsBatch,
} from "../src/index.js";

describe("mark SVG attribute rules", () => {
  it("computes batchKindClass distinguishing paths from areas", () => {
    expect(batchKindClass(fromPartial<PointsBatch>({ kind: "points" }))).toBe("points");
    expect(batchKindClass(fromPartial<PathsBatch>({ kind: "paths" }))).toBe("paths");
    expect(batchKindClass(fromPartial<PathsBatch>({ kind: "paths", fills: ["#111"] }))).toBe(
      "areas",
    );
    expect(batchKindClass(fromPartial<RectsBatch>({ kind: "rects" }))).toBe("rects");
    expect(batchKindClass(fromPartial<SegmentsBatch>({ kind: "segments" }))).toBe("segments");
    expect(batchKindClass(fromPartial<GlyphsBatch>({ kind: "glyphs" }))).toBe("glyphs");
  });

  it("formats glow filter URLs for paths and segments only in full paint mode", () => {
    const glow = { id: "gg-paint-l0-p0-glow", color: "#00aaff", radius: 4, opacity: 0.5 };
    const paths = fromPartial<PathsBatch>({ kind: "paths", glow });
    const segments = fromPartial<SegmentsBatch>({ kind: "segments", glow });
    const points = fromPartial<PointsBatch>({ kind: "points" });
    expect(batchGlowFilter(paths, "full", "plot-")).toBe("url(#plot-gg-paint-l0-p0-glow)");
    expect(batchGlowFilter(segments, "full", "")).toBe("url(#gg-paint-l0-p0-glow)");
    expect(batchGlowFilter(paths, "fallback", "plot-")).toBeUndefined();
    expect(batchGlowFilter(points, "full", "")).toBeUndefined();
    expect(batchGlowFilter(fromPartial<PathsBatch>({ kind: "paths" }), "full", "")).toBeUndefined();
  });

  it("formats dash arrays and omits empty solid dashes", () => {
    expect(dashString([])).toBeUndefined();
    expect(dashString([6, 4])).toBe("6 4");
  });

  it("formats focus opacity with px() two-decimal rounding and omits raw 1 only", () => {
    expect(formatFocusOpacity(1, undefined, 0.36)).toBeUndefined();
    expect(formatFocusOpacity(1, true, 0.36)).toBeUndefined();
    expect(formatFocusOpacity(1, false, 0.36)).toBe("0.36");
    // 0.7 * 0.25 = 0.175 -> rounds to 0.18 with px().
    expect(formatFocusOpacity(0.7, false, 0.25)).toBe("0.18");
    // 0.997 !== 1 so the attribute stays emitted, rounded to "1" by px().
    expect(formatFocusOpacity(0.997, undefined, 0.36)).toBe("1");
    expect(formatFocusOpacity(0.997, true, 0.36)).toBe("1");
  });

  it("re-exports core formatting, escaping, glyph-box, and paint helpers", () => {
    expect(px(12.345)).toBe("12.35");
    expect(escapeXML(`a < b > c & "d"`)).toBe("a &lt; b &gt; c &amp; &quot;d&quot;");
    expect(labelBoxOrigin(10, 20, 8, 4, "middle", 2)).toEqual({ x: 6, y: 18 });
    expect(
      paintsGlyphBoxes(
        fromPartial<GlyphsBatch>({
          kind: "glyphs",
          boxWidths: new Float32Array([10]),
          boxHeights: new Float32Array([8]),
        }),
      ),
    ).toBe(false);
    expect(typeof collectPaintResources).toBe("function");
    expect(typeof paintDefsSvg).toBe("function");
    expect(paintFill("#111", undefined, "full", "s-")).toBe("#111");
    expect(paintStroke("#222", undefined, "full", "s-")).toBe("#222");
  });
});
