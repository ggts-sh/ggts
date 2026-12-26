/**
 * Mark/batch SVG emitters for the pure renderer.
 * Public: countMarks, pathData, labelBoxOrigin, paintFill, paintStroke, paintsGlyphBoxes.
 * Internal: renderBatch.
 */
import { renderPrimitiveCount } from "./candidate-geometry.js";
import { type ResolvedGradientPaint } from "./mark-paint.js";
import {
  batchGlowFilter,
  batchKindClass,
  dashString,
  type PaintRenderMode,
} from "./mark-svg-rules.js";
import {
  pointFillAt,
  pointShapeGeometry,
  pointShapePathD,
  resolveGlyphHalo,
  resolveGlyphMark,
  resolvePathMark,
  resolveRectMark,
  resolveSegmentMark,
} from "./mark-style.js";
import type {
  GeometryBatch,
  GlyphsBatch,
  PathsBatch,
  PointsBatch,
  RectsBatch,
  Scene,
  SegmentsBatch,
} from "./scene.js";
import type { PointShape } from "./scales/style.js";
import type { ThemeTokens } from "./theme.js";
import { POINT_SHAPE_NAMES } from "@ggts-sh/spec";

import { stepCorners } from "./path-step.js";
import { ringCuts } from "./ring-cuts.js";
import { escapeXML, pathText, px, startPath, themeAttr, writePoint } from "./render-svg-format.js";

/** When `"fallback"`, use solid paint fallbacks and skip glow filters. */
export type { PaintRenderMode };

export function paintFill(
  solid: string,
  paint: ResolvedGradientPaint | undefined,
  mode: PaintRenderMode,
  scope = "",
): string {
  if (paint === undefined || mode === "fallback") return solid;
  return `url(#${scope}${paint.id})`;
}

export function paintStroke(
  solid: string,
  paint: ResolvedGradientPaint | undefined,
  mode: PaintRenderMode,
  scope = "",
): string {
  if (paint === undefined || mode === "fallback") return solid;
  return `url(#${scope}${paint.id})`;
}

function glowAttr(batch: GeometryBatch, mode: PaintRenderMode, scope = ""): string {
  const filter = batchGlowFilter(batch, mode, scope);
  return filter === undefined ? "" : ` filter="${filter}"`;
}

export function countMarks(scene: Scene): number {
  let marks = 0;
  for (const batch of scene.batches) marks += renderPrimitiveCount(batch);
  return marks;
}

export function pointShape(
  shape: PointShape,
  x: number,
  y: number,
  size: number,
  fill: string,
): string {
  const className = `gg-shape-${shape}`;
  const geometry = pointShapeGeometry(shape, x, y, size);
  switch (geometry.kind) {
    case "rect":
      return `<rect class="${className}" x="${px(geometry.x)}" y="${px(geometry.y)}" width="${px(geometry.width)}" height="${px(geometry.height)}" fill="${fill}"/>`;
    case "polygon":
      return `<path class="${className}" d="${pointShapePathD(geometry, px)}" fill="${fill}"/>`;
    case "lines":
      return `<path class="${className}" d="${pointShapePathD(geometry, px)}" fill="none" stroke="${fill}" stroke-width="${px(geometry.strokeWidth)}"/>`;
    case "circle":
      if (geometry.mode === "stroke") {
        return `<circle class="${className}" cx="${px(geometry.cx)}" cy="${px(geometry.cy)}" r="${px(geometry.r)}" fill="none" stroke="${fill}" stroke-width="${px(geometry.strokeWidth)}"/>`;
      }
      return `<circle class="${className}" cx="${px(geometry.cx)}" cy="${px(geometry.cy)}" r="${px(geometry.r)}" fill="${fill}"/>`;
    default: {
      const exhaustive: never = geometry;
      throw new Error(`unknown point shape geometry: ${JSON.stringify(exhaustive)}`);
    }
  }
}

function alphaAttr(alpha: number): string {
  return alpha === 1 ? "" : ` opacity="${px(alpha)}"`;
}

/**
 * Inherited paint opacity for point batches (#2072). Unlike group `opacity`,
 * SVG `fill-opacity` / `stroke-opacity` on `<g>` do not isolate the group into
 * an offscreen buffer, so overlapping points accumulate opacity individually
 * without repeating `opacity` on every mark. Every point shape paints either
 * fill or stroke (never both), so both channels compose cleanly.
 */
function pointGroupAlphaAttrs(alpha: number): string {
  if (alpha === 1) return "";
  const formatted = px(alpha);
  return ` fill-opacity="${formatted}" stroke-opacity="${formatted}"`;
}

function renderPoints(batch: PointsBatch, theme: ThemeTokens): string {
  const n = batch.rowIndex.length;
  const themeInk = themeAttr("ink", theme);
  // Monomorphic string growth (no per-mark array slots + final join) — the
  // same pattern pathRingData uses for dense lines. Style fields are read
  // inline exactly as resolvePointMark reads them; circles (the scatter
  // default) emit directly instead of building geometry twice (the old
  // path computed pointShapeGeometry in resolvePointMark AND in
  // pointShape) and running a per-mark opacity .replace.
  let out = `<g class="gg-batch gg-points" data-layer="${batch.layerIndex}"${pointGroupAlphaAttrs(batch.alpha)}>`;
  const positions = batch.positions;
  const batchShape = escapeXML(batch.shape) as PointShape;
  for (let j = 0; j < n; j++) {
    const size = batch.sizes?.[j] ?? batch.size;
    const shape =
      batch.shapeIndexes === undefined ? batchShape : POINT_SHAPE_NAMES[batch.shapeIndexes[j]!]!;
    const fill = pointFillAt(batch, j, themeInk);
    const opacity = batch.alphas === undefined ? "" : alphaAttr(batch.alphas?.[j] ?? 1);
    const x = positions[j * 2]!;
    const y = positions[j * 2 + 1]!;
    if (shape === "circle") {
      out += `<circle class="gg-shape-circle" cx="${px(x)}" cy="${px(y)}" r="${px(size)}" fill="${fill}"${opacity}/>`;
    } else {
      const mark = pointShape(shape, x, y, size, fill);
      out += opacity === "" ? mark : mark.replace("/>", `${opacity}/>`);
    }
  }
  out += "</g>";
  return out;
}

/** ASCII codes of the path commands M and L. */
const MOVE = 77;
const LINE = 76;

/** Path data for one closed/open ring span (step-hv / step-vh / step-mid bends). */
function pathRingData(
  positions: Float32Array,
  start: number,
  end: number,
  curve: PathsBatch["curve"],
  closed: boolean,
): string {
  if (end <= start) return "";
  startPath();
  writePoint(MOVE, positions[start * 2]!, positions[start * 2 + 1]!);
  for (let j = start + 1; j < end; j++) {
    const x = positions[j * 2]!;
    const y = positions[j * 2 + 1]!;
    if (curve === "step" || curve === "step-hv" || curve === "step-vh") {
      const prevX = positions[(j - 1) * 2]!;
      const prevY = positions[(j - 1) * 2 + 1]!;
      for (const c of stepCorners(prevX, prevY, x, y, curve)) writePoint(LINE, c.x, c.y);
    }
    writePoint(LINE, x, y);
  }
  return closed ? `${pathText()}Z` : pathText();
}

/**
 * Path data for one subpath. When `ringStarts` lists interior ring starts inside
 * [start, end), emits multiple M…Z rings for even-odd polygon holes.
 *
 * `ringStarts` must be ascending in vertex order, as {@link PathsBatch} emits
 * it — the rings come from consecutive cut pairs, so any other order pairs the
 * wrong vertices.
 */
export function pathData(
  positions: Float32Array,
  start: number,
  end: number,
  curve: PathsBatch["curve"],
  closed = false,
  ringStarts?: ArrayLike<number>,
): string {
  if (end <= start) return "";
  if (ringStarts === undefined || ringStarts.length === 0 || !closed) {
    return pathRingData(positions, start, end, curve, closed);
  }
  const cuts = ringCuts(ringStarts, start, end);
  const parts: string[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const d = pathRingData(positions, cuts[i]!, cuts[i + 1]!, curve, true);
    if (d !== "") parts.push(d);
  }
  return parts.join("");
}

function dashAttrFromDash(dash: readonly number[]): string {
  const value = dashString(dash);
  return value === undefined ? "" : ` stroke-dasharray="${value}"`;
}

function renderPaths(
  batch: PathsBatch,
  theme: ThemeTokens,
  mode: PaintRenderMode = "full",
  scope = "",
): string {
  const isArea = batch.fills !== undefined;
  const parts: string[] = [
    `<g class="gg-batch gg-${batchKindClass(batch)}" data-layer="${batch.layerIndex}"${alphaAttr(batch.alpha)}${glowAttr(batch, mode, scope)}>`,
  ];
  const themeColors = { ink: themeAttr("ink", theme), accent: themeAttr("accent", theme) };
  const subpaths = batch.pathOffsets.length - 1;
  const fillRuleAttr =
    batch.fillRule === "evenodd"
      ? ' fill-rule="evenodd"'
      : batch.fillRule === "nonzero"
        ? ' fill-rule="nonzero"'
        : "";
  for (let s = 0; s < subpaths; s++) {
    const d = pathData(
      batch.positions,
      batch.pathOffsets[s]!,
      batch.pathOffsets[s + 1]!,
      batch.curve,
      batch.closed === true,
      batch.ringStarts,
    );
    if (d === "") continue;
    const style = resolvePathMark(batch, s, themeColors);
    const alpha = batch.alphas?.[s];
    if (isArea) {
      const fill = paintFill(
        style.fill === "none" ? themeColors.accent : style.fill,
        batch.fillPaint,
        mode,
        scope,
      );
      if (style.stroke === "none") {
        parts.push(
          `<path d="${d}" fill="${fill}" stroke="none"${fillRuleAttr}${alpha === undefined ? "" : alphaAttr(alpha)}/>`,
        );
      } else {
        const stroke = paintStroke(style.stroke, batch.strokePaint, mode, scope);
        parts.push(
          `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${px(style.width)}"${dashAttrFromDash(style.dash)}${fillRuleAttr}${alpha === undefined ? "" : alphaAttr(alpha)} stroke-linejoin="${escapeXML(style.linejoin)}" stroke-linecap="${escapeXML(style.linecap)}"/>`,
        );
      }
    } else {
      const stroke = paintStroke(
        style.stroke === "none" ? themeColors.ink : style.stroke,
        batch.strokePaint,
        mode,
        scope,
      );
      parts.push(
        `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${px(style.width)}"${dashAttrFromDash(style.dash)}${alpha === undefined ? "" : alphaAttr(alpha)} stroke-linejoin="${escapeXML(style.linejoin)}" stroke-linecap="${escapeXML(style.linecap)}"/>`,
      );
    }
  }
  parts.push("</g>");
  return parts.join("");
}

function renderRects(batch: RectsBatch, theme: ThemeTokens): string {
  const n = batch.rects.length / 4;
  const themeColors = {
    accent: themeAttr("accent", theme),
    paper: themeAttr("paper", theme),
    ink: themeAttr("ink", theme),
  };
  // Monomorphic string growth (same pattern as renderPoints/pathRingData).
  let out = `<g class="gg-batch gg-rects" data-layer="${batch.layerIndex}"${alphaAttr(batch.alpha)}>`;
  for (let j = 0; j < n; j++) {
    const style = resolveRectMark(batch, j, themeColors);
    const strokeAttr =
      style.stroke === undefined
        ? ""
        : ` stroke="${style.stroke}" stroke-width="${px(style.strokeWidth)}"${dashAttrFromDash(style.dash)}`;
    const opacity = batch.alphas === undefined ? "" : alphaAttr(style.alpha);
    out += `<rect x="${px(batch.rects[j * 4]!)}" y="${px(batch.rects[j * 4 + 1]!)}" width="${px(batch.rects[j * 4 + 2]!)}" height="${px(batch.rects[j * 4 + 3]!)}" fill="${style.fill}"${strokeAttr}${opacity}/>`;
  }
  out += "</g>";
  return out;
}

function renderSegments(
  batch: SegmentsBatch,
  theme: ThemeTokens,
  mode: PaintRenderMode = "full",
  scope = "",
): string {
  const n = batch.segments.length / 4;
  const themeInk = themeAttr("ink", theme);
  const linecap =
    batch.linecap === undefined ? "" : ` stroke-linecap="${escapeXML(batch.linecap)}"`;
  let out = `<g class="gg-batch gg-segments" data-layer="${batch.layerIndex}"${alphaAttr(batch.alpha)}${glowAttr(batch, mode, scope)}>`;
  for (let j = 0; j < n; j++) {
    const mark = resolveSegmentMark(batch, j, themeInk);
    const stroke = paintStroke(mark.stroke, batch.strokePaint, mode, scope);
    const linewidth = mark.width;
    const style = `${dashAttrFromDash(mark.dash)}${batch.alphas === undefined ? "" : alphaAttr(mark.alpha)}${linecap}`;
    if (batch.renderPositions !== undefined && batch.renderPathOffsets !== undefined) {
      const d = pathData(
        batch.renderPositions,
        batch.renderPathOffsets[j]!,
        batch.renderPathOffsets[j + 1]!,
        "linear",
      );
      out += `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${px(linewidth)}"${style}/>`;
    } else {
      out += `<line x1="${px(batch.segments[j * 4]!)}" y1="${px(batch.segments[j * 4 + 1]!)}" x2="${px(batch.segments[j * 4 + 2]!)}" y2="${px(batch.segments[j * 4 + 3]!)}" stroke="${stroke}" stroke-width="${px(linewidth)}"${style}/>`;
    }
  }
  out += "</g>";
  return out;
}

/** Panel-local box origin for a glyph anchor + box size (geom_label / sf_label). */
export function labelBoxOrigin(
  x: number,
  y: number,
  width: number,
  height: number,
  anchor: "start" | "middle" | "end",
  padding: number,
): { x: number; y: number } {
  let left = x - width / 2;
  if (anchor === "start") left = x - padding;
  else if (anchor === "end") left = x - width + padding;
  return { x: left, y: y - height / 2 };
}

/**
 * Measured extents alone do not paint a label box (geom_text measures for
 * inspect hover/hit). Visual chrome is geom_label / sf_label only.
 */
export function paintsGlyphBoxes(batch: GlyphsBatch): boolean {
  return (
    batch.boxWidths !== undefined &&
    batch.boxHeights !== undefined &&
    (batch.boxRadius !== undefined ||
      batch.boxFill !== undefined ||
      batch.boxFills !== undefined ||
      batch.boxStroke !== undefined ||
      batch.boxStrokes !== undefined)
  );
}

function renderGlyphs(batch: GlyphsBatch, theme: ThemeTokens): string {
  let out = `<g class="gg-batch gg-glyphs" data-layer="${batch.layerIndex}" font-size="${px(batch.size)}" text-anchor="${escapeXML(batch.anchor)}"${alphaAttr(batch.alpha)}>`;
  const n = batch.texts.length;
  const themeInk = themeAttr("ink", theme);
  const themePaper = themeAttr("paper", theme);
  const halo = resolveGlyphHalo(batch, theme);
  const haloAttrs =
    halo === undefined
      ? ""
      : ` paint-order="stroke" stroke-linejoin="round" stroke="${escapeXML(halo.stroke)}" stroke-width="${px(halo.width)}"`;
  const hasBox = paintsGlyphBoxes(batch);
  for (let j = 0; j < n; j++) {
    out += renderGlyph(batch, j, themeInk, themePaper, hasBox, haloAttrs);
  }
  out += "</g>";
  return out;
}

function renderGlyph(
  batch: GlyphsBatch,
  index: number,
  themeInk: string,
  themePaper: string,
  hasBox: boolean,
  haloAttrs: string,
): string {
  const mark = resolveGlyphMark(batch, index, themeInk);
  const size = batch.sizes === undefined ? undefined : mark.size;
  const alpha = batch.alphas === undefined ? undefined : mark.alpha;
  const tx = batch.positions[index * 2]!;
  const ty = batch.positions[index * 2 + 1]!;
  const box = hasBox ? renderGlyphBox(batch, index, tx, ty, alpha, themeInk, themePaper) : "";
  const anchorX = batch.repelAnchors?.[index * 2];
  const anchorY = batch.repelAnchors?.[index * 2 + 1];
  const leader =
    anchorX === undefined || anchorY === undefined || Math.hypot(tx - anchorX, ty - anchorY) <= 0.5
      ? ""
      : `<line class="gg-repel-leader" x1="${px(anchorX)}" y1="${px(anchorY)}" x2="${px(tx)}" y2="${px(ty)}" stroke="${batch.leaderColor ?? mark.fill}" stroke-width="${px(batch.leaderWidth ?? 1)}" shape-rendering="crispEdges" vector-effect="non-scaling-stroke"${alpha === undefined ? "" : alphaAttr(alpha)}/>`;
  return `${leader}${box}<text x="${px(tx)}" y="${px(ty)}" dy="0.32em" fill="${mark.fill}"${haloAttrs}${size === undefined ? "" : ` font-size="${px(size)}"`}${alpha === undefined ? "" : alphaAttr(alpha)}>${escapeXML(batch.texts[index]!)}</text>`;
}

function renderGlyphBox(
  batch: GlyphsBatch,
  index: number,
  tx: number,
  ty: number,
  alpha: number | undefined,
  themeInk: string,
  themePaper: string,
): string {
  const bw = batch.boxWidths![index]!;
  const bh = batch.boxHeights![index]!;
  const origin = labelBoxOrigin(tx, ty, bw, bh, batch.anchor, batch.boxPadding ?? 0);
  const boxFill = batch.boxFills?.[index] ?? batch.boxFill ?? themePaper;
  const boxStroke = batch.boxStrokes?.[index] ?? batch.boxStroke ?? themeInk;
  const sw = batch.boxStrokeWidth ?? 0.5;
  const rx = batch.boxRadius ?? 0;
  return `<rect x="${px(origin.x)}" y="${px(origin.y)}" width="${px(bw)}" height="${px(bh)}" rx="${px(rx)}" ry="${px(rx)}" fill="${boxFill}" stroke="${boxStroke}" stroke-width="${px(sw)}"${alpha === undefined ? "" : alphaAttr(alpha)}/>`;
}

const COLOR_KEYS = [
  "fill",
  "fills",
  "stroke",
  "strokes",
  "color",
  "colors",
  "colorPalette",
  "boxFill",
  "boxFills",
  "boxStroke",
  "boxStrokes",
  "leaderColor",
] as const;

const escapeColor = (color: string | null) => (color === null ? null : escapeXML(color));

/**
 * A constant color of a spec can be any text. One search in the different colors of the batch
 * costs much less than one search for each mark.
 */
function escapeColors(batch: GeometryBatch): GeometryBatch {
  type Colors = Partial<Record<(typeof COLOR_KEYS)[number], string | null | (string | null)[]>>;
  const colors: Colors = batch;
  const unsafe = COLOR_KEYS.some((key) => {
    const value = colors[key];
    const unique = typeof value === "string" ? [value] : [...new Set(value)];
    return /[&<>"]/.test(unique.join(""));
  });
  if (!unsafe) return batch;
  const safe: Colors = {};
  for (const key of COLOR_KEYS) {
    const value = colors[key];
    if (value !== undefined) {
      safe[key] = Array.isArray(value)
        ? value.map((color) => escapeColor(color))
        : escapeColor(value);
    }
  }
  return Object.assign({ ...batch }, safe);
}

/** Dispatch one geometry batch to its emitter (internal to the pure renderer). */
export function renderBatch(
  input: GeometryBatch,
  theme: ThemeTokens,
  mode: PaintRenderMode = "full",
  scope = "",
  clipPath?: string,
): string {
  const batch = escapeColors(input);
  let markup: string;
  switch (batch.kind) {
    case "points":
      markup = renderPoints(batch, theme);
      break;
    case "paths":
      markup = renderPaths(batch, theme, mode, scope);
      break;
    case "rects":
      markup = renderRects(batch, theme);
      break;
    case "segments":
      markup = renderSegments(batch, theme, mode, scope);
      break;
    case "glyphs":
      markup = renderGlyphs(batch, theme);
      break;
    default: {
      const exhaustive: never = batch;
      throw new Error(`unknown batch kind: ${JSON.stringify(exhaustive)}`);
    }
  }
  return clipPath === undefined ? markup : markup.replace(">", ` clip-path="${clipPath}">`);
}
