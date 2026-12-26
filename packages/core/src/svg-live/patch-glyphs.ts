/**
 * Positional patching of text-mark batch groups for the live-update path.
 * New text elements need a new text layout, which costs more than all other
 * work of an update, so elements that do not change stay as they are. The
 * written attrs must match the renderGlyphs emitter attribute-for-attribute
 * (see ../render-svg-marks.ts); a false return is always safe, a wrong patch
 * never is.
 */
import { resolveGlyphHalo, resolveGlyphMark } from "../mark-style.js";
import { px } from "../render-svg-format.js";
import { paintsGlyphBoxes, renderBatch } from "../render-svg-marks.js";
import type { GlyphsBatch } from "../scene.js";
import { themeVar } from "../theme.js";
import { writeAttrs, type AttrMap } from "./patch-attrs.js";
import type { BatchPatchContext } from "./patch-attrs.js";
import { patchMarkup } from "./patch-markup.js";

function groupAttrs(batch: GlyphsBatch): AttrMap {
  return { "font-size": px(batch.size), "text-anchor": batch.anchor };
}

/** Attributes of one text without box and leader line, mirroring renderGlyph exactly. */
function textAttrs(batch: GlyphsBatch, ctx: BatchPatchContext): (j: number) => AttrMap {
  const ink = themeVar("ink", ctx.theme);
  const halo = resolveGlyphHalo(batch, ctx.theme);
  const shared: AttrMap =
    halo === undefined
      ? {}
      : {
          "paint-order": "stroke",
          "stroke-linejoin": "round",
          stroke: halo.stroke,
          "stroke-width": px(halo.width),
        };
  return (j) => {
    const mark = resolveGlyphMark(batch, j, ink);
    const attrs: AttrMap = {
      ...shared,
      x: px(batch.positions[j * 2]!),
      y: px(batch.positions[j * 2 + 1]!),
      fill: mark.fill,
    };
    if (batch.sizes !== undefined) attrs["font-size"] = px(mark.size);
    if (mark.alpha !== 1) attrs["opacity"] = px(mark.alpha);
    return attrs;
  };
}

export function patchGlyphs(
  group: SVGGElement,
  prev: GlyphsBatch,
  next: GlyphsBatch,
  ctx: BatchPatchContext,
): boolean {
  if ([prev, next].some((b) => paintsGlyphBoxes(b) || b.repelAnchors !== undefined)) {
    // Strip group alpha so opacity-only toggles patch via patchGroupAttrs without replacing <text>.
    const before = renderBatch(
      prev.alpha === 1 ? prev : { ...prev, alpha: 1 },
      ctx.theme,
      ctx.paintMode,
      ctx.idScope,
      ctx.clipPath,
    );
    const after = renderBatch(
      next.alpha === 1 ? next : { ...next, alpha: 1 },
      ctx.theme,
      ctx.paintMode,
      ctx.idScope,
      ctx.clipPath,
    );
    return before === after || patchMarkup([group], before, after);
  }
  const kids = group.children;
  if (kids.length !== next.texts.length) return false;
  writeAttrs(group, groupAttrs(next), groupAttrs(prev));
  const prevAttrs = textAttrs(prev, ctx);
  const nextAttrs = textAttrs(next, ctx);
  for (let j = 0; j < kids.length; j++) {
    const el = kids[j]!;
    if (el.tagName !== "text") return false;
    writeAttrs(el, nextAttrs(j), prevAttrs(j));
    const text = next.texts[j]!;
    if (prev.texts[j] === text) continue;
    // The parser of a new batch changes these characters.
    if (text.includes("\r") || text.includes("\0")) return false;
    el.textContent = text;
  }
  return true;
}
