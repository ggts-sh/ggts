/**
 * Positional patching of rect-mark batch groups (bars) for the live-update
 * path (#1471). The written attrs must match the renderRects emitter
 * attribute-for-attribute (see ../render-svg-marks.ts); a false return is
 * always safe, a wrong patch never is.
 */
import { resolveRectMark } from "../mark-style.js";
import { dashString } from "../mark-svg-rules.js";
import type { RectsBatch } from "../scene.js";
import { themeVar } from "../theme.js";
import { px } from "../render-svg-format.js";
import { writeAttrs, writeOrRemove, type AttrMap } from "./patch-attrs.js";
import type { BatchPatchContext } from "./patch-attrs.js";

const BOX = ["x", "y", "width", "height"] as const;

/** Attributes of one rect mark without its box, mirroring renderRects exactly. */
function rectStyle(
  batch: RectsBatch,
  j: number,
  themeColors: { accent: string; paper: string; ink: string },
): AttrMap {
  const style = resolveRectMark(batch, j, themeColors);
  const attrs: AttrMap = { fill: style.fill };
  if (style.stroke !== undefined) {
    attrs["stroke"] = style.stroke;
    attrs["stroke-width"] = px(style.strokeWidth);
    const dash = dashString(style.dash);
    if (dash !== undefined) attrs["stroke-dasharray"] = dash;
  }
  if (batch.alphas !== undefined && style.alpha !== 1) attrs["opacity"] = px(style.alpha);
  return attrs;
}

export function patchRects(
  group: SVGGElement,
  prev: RectsBatch,
  next: RectsBatch,
  ctx: BatchPatchContext,
): boolean {
  const themeColors = {
    accent: themeVar("accent", ctx.theme),
    paper: themeVar("paper", ctx.theme),
    ink: themeVar("ink", ctx.theme),
  };
  const kids = group.children;
  const n = next.rects.length / 4;
  if (kids.length !== n) return false;
  for (let j = 0; j < n; j++) {
    const el = kids[j]!;
    if (el.tagName !== "rect") return false;
    // Most updates move one side of a bar: format only the numbers that moved.
    for (let c = 0; c < 4; c++) {
      const from = prev.rects[j * 4 + c]!;
      const to = next.rects[j * 4 + c]!;
      if (to !== from) writeOrRemove(el, BOX[c]!, px(to), px(from));
    }
    writeAttrs(el, rectStyle(next, j, themeColors), rectStyle(prev, j, themeColors));
  }
  return true;
}
