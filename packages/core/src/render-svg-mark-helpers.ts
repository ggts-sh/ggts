/**
 * Pure SVG mark helpers shared across the string renderer, svg-live, and Svelte.
 * Keeps paintFill, paintStroke, pathData, labelBoxOrigin, paintsGlyphBoxes,
 * and pointShape separate from string mark emitters (render-svg-marks.js).
 */
import type { ResolvedGradientPaint } from "./mark-paint.js";
import { pointShapeGeometry, pointShapePathD } from "./mark-style.js";
import type { PaintRenderMode } from "./mark-svg-rules.js";
import { stepCorners } from "./path-step.js";
import { pathText, px, startPath, writePoint } from "./render-svg-format.js";
import { ringCuts } from "./ring-cuts.js";
import type { PointShape } from "./scales/style.js";
import type { GlyphsBatch, PathsBatch } from "./scene.js";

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
