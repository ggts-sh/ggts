/**
 * Positional patching of segment-mark batch groups for the live-update path
 * (#1471). The written attrs must match the renderSegments emitter
 * attribute-for-attribute (see ../render-svg-marks.ts); a false return is
 * always safe, a wrong patch never is.
 */
import { resolveSegmentMark } from "../mark-style.js";
import type { SegmentsBatch } from "../scene.js";
import { themeVar } from "../theme.js";
import { paintStroke, pathData } from "../render-svg-marks.js";
import { px } from "../render-svg-format.js";
import { writeAttrs, type AttrMap } from "./patch-attrs.js";
import type { BatchPatchContext } from "./patch-attrs.js";

/** True when segment j's tessellated vertices are bit-identical between scenes. */
function sameSegmentPathGeometry(prev: SegmentsBatch, next: SegmentsBatch, j: number): boolean {
  const prevOffsets = prev.renderPathOffsets;
  const nextOffsets = next.renderPathOffsets;
  const prevPos = prev.renderPositions;
  const nextPos = next.renderPositions;
  if (
    prevOffsets === undefined ||
    nextOffsets === undefined ||
    prevPos === undefined ||
    nextPos === undefined
  ) {
    return false;
  }
  const prevStart = prevOffsets[j]!;
  const prevEnd = prevOffsets[j + 1]!;
  const start = nextOffsets[j]!;
  const end = nextOffsets[j + 1]!;
  const length = end - start;
  if (length !== prevEnd - prevStart) return false;
  for (let i = 0; i < length * 2; i++) {
    if (prevPos[prevStart * 2 + i] !== nextPos[start * 2 + i]) return false;
  }
  return true;
}

/** Attributes of one segment mark, mirroring renderSegments exactly. */
function segmentAttrs(
  batch: SegmentsBatch,
  j: number,
  themeInk: string,
  ctx: BatchPatchContext,
  includeEndpoints: boolean,
): AttrMap {
  const mark = resolveSegmentMark(batch, j, themeInk);
  const stroke = paintStroke(mark.stroke, batch.strokePaint, ctx.paintMode, ctx.idScope);
  const attrs: AttrMap = {};
  if (batch.renderPositions !== undefined && batch.renderPathOffsets !== undefined) {
    attrs["fill"] = "none";
  } else if (includeEndpoints) {
    attrs["x1"] = px(batch.segments[j * 4]!);
    attrs["y1"] = px(batch.segments[j * 4 + 1]!);
    attrs["x2"] = px(batch.segments[j * 4 + 2]!);
    attrs["y2"] = px(batch.segments[j * 4 + 3]!);
  }
  attrs["stroke"] = stroke;
  attrs["stroke-width"] = px(mark.width);
  if (mark.dash.length > 0) attrs["stroke-dasharray"] = mark.dash.join(" ");
  if (batch.alphas !== undefined && mark.alpha !== 1) attrs["opacity"] = px(mark.alpha);
  if (mark.linecap !== undefined) attrs["stroke-linecap"] = mark.linecap;
  return attrs;
}

export function patchSegments(
  group: SVGGElement,
  prev: SegmentsBatch,
  next: SegmentsBatch,
  ctx: BatchPatchContext,
): boolean {
  const themeInk = themeVar("ink", ctx.theme);
  const kids = group.children;
  const n = next.rowIndex.length;
  if (kids.length !== n) return false;
  const asPath = next.renderPositions !== undefined && next.renderPathOffsets !== undefined;
  const tag = asPath ? "path" : "line";
  for (let j = 0; j < n; j++) {
    const el = kids[j]!;
    if (el.tagName !== tag) return false;
    if (asPath && !sameSegmentPathGeometry(prev, next, j)) {
      const d = pathData(
        next.renderPositions!,
        next.renderPathOffsets![j]!,
        next.renderPathOffsets![j + 1]!,
        "linear",
      );
      if (el.getAttribute("d") !== d) el.setAttribute("d", d);
    }
    writeAttrs(
      el,
      segmentAttrs(next, j, themeInk, ctx, !asPath),
      segmentAttrs(prev, j, themeInk, ctx, !asPath),
    );
  }
  return true;
}
