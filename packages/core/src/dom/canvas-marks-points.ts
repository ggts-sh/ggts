/// <reference lib="dom" />
/**
 * Canvas point (and point-subset) drawers.
 */
import { resolvePointMark, type PointShapeGeometry } from "../mark-style.js";
import type { PointsBatch } from "../scene.js";
import type { ThemeTokens } from "../theme-construct.js";
import { themeVar } from "../theme-resolve.js";
import type { ColorResolver } from "./canvas-dom.js";
import { maskIncludes, type PrimitiveFocusMask } from "./canvas-marks-mask.js";

function traceGeometry(ctx: CanvasRenderingContext2D, geometry: PointShapeGeometry): void {
  switch (geometry.kind) {
    case "rect":
      ctx.rect(geometry.x, geometry.y, geometry.width, geometry.height);
      break;
    case "polygon": {
      const [first, ...rest] = geometry.points;
      if (first === undefined) return;
      ctx.moveTo(first[0], first[1]);
      for (const [x, y] of rest) ctx.lineTo(x, y);
      ctx.closePath();
      break;
    }
    case "lines":
      for (const [a, b] of geometry.segments) {
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      }
      break;
    case "circle":
      ctx.moveTo(geometry.cx + geometry.r, geometry.cy);
      ctx.arc(geometry.cx, geometry.cy, geometry.r, 0, Math.PI * 2);
      break;
  }
}

function tracePoint(ctx: CanvasRenderingContext2D, batch: PointsBatch, j: number): void {
  const style = resolvePointMark(batch, j, "#000");
  traceGeometry(ctx, style.geometry);
}

/** Filled circle: same commands as `pointShapeGeometry("circle")` without the object. */
function traceFilledCircle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function traceFilledCircles(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  indexes: ArrayLike<number> | null,
): void {
  const r = batch.size;
  const positions = batch.positions;
  if (indexes === null) {
    const n = batch.rowIndex.length;
    for (let j = 0; j < n; j++) {
      traceFilledCircle(ctx, positions[j * 2]!, positions[j * 2 + 1]!, r);
    }
    return;
  }
  for (let i = 0; i < indexes.length; i++) {
    const j = indexes[i]!;
    traceFilledCircle(ctx, positions[j * 2]!, positions[j * 2 + 1]!, r);
  }
}

function isFilledCircleBatch(batch: PointsBatch): boolean {
  return batch.shape === "circle";
}

/** Chromium's fill cost rises sharply beyond this many circle subpaths. */
const MAX_CIRCLES_PER_PATH = 2_048;
const HEX_ALPHA_4 = /^#[\da-f]{3}[\da-e]$/i;
const HEX_ALPHA_8 = /^#[\da-f]{6}(?!ff$)[\da-f]{2}$/i;
const COMMA_ALPHA_FN = /^(?:rgb|hsl)\([^,]+,[^,]+,[^,]+,/;

function colorMayHaveAlpha(color: string): boolean {
  const trimmed = color.trim();
  if (trimmed.startsWith("#")) {
    return HEX_ALPHA_4.test(trimmed) || HEX_ALPHA_8.test(trimmed);
  }
  const lower = trimmed.toLowerCase();
  return (
    lower === "transparent" ||
    lower.includes("/") ||
    lower.startsWith("rgba(") ||
    lower.startsWith("hsla(") ||
    lower.startsWith("color-mix(") ||
    COMMA_ALPHA_FN.test(lower)
  );
}

/**
 * Multiple marks can share one Canvas path fill only when the draw is fully
 * opaque (globalAlpha >= 1 and no embedded color alpha) and within Chromium's
 * circle-subpath cliff. Merging translucent marks into one path flattens
 * overlapping marks to a single alpha layer instead of accumulating density
 * per mark (issue #2072).
 */
function canBatchPathFill(
  ctx: CanvasRenderingContext2D,
  resolvedColor: string,
  count: number,
  circles: boolean,
): boolean {
  if (ctx.globalAlpha < 1) return false;
  if (colorMayHaveAlpha(resolvedColor)) return false;
  return !circles || count <= MAX_CIRCLES_PER_PATH;
}

function fillOnePoint(ctx: CanvasRenderingContext2D, batch: PointsBatch, j: number): void {
  ctx.beginPath();
  if (isFilledCircleBatch(batch)) {
    ctx.arc(batch.positions[j * 2]!, batch.positions[j * 2 + 1]!, batch.size, 0, Math.PI * 2);
  } else {
    tracePoint(ctx, batch, j);
  }
  ctx.fill();
}

function fillOpaquePointList(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  resolvedColor: string,
  list: readonly number[],
): void {
  if (list.length === 0) return;
  const circles = isFilledCircleBatch(batch);
  ctx.fillStyle = resolvedColor;
  if (canBatchPathFill(ctx, resolvedColor, list.length, circles)) {
    ctx.beginPath();
    if (circles) traceFilledCircles(ctx, batch, list);
    else for (const j of list) tracePoint(ctx, batch, j);
    ctx.fill();
    return;
  }
  for (let i = 0; i < list.length; i++) {
    fillOnePoint(ctx, batch, list[i]!);
  }
}

function fillPointRange(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  resolvedColor: string,
  start: number,
  end: number,
  include: ((index: number) => boolean) | null,
): void {
  const circles = isFilledCircleBatch(batch);
  ctx.fillStyle = resolvedColor;
  if (!canBatchPathFill(ctx, resolvedColor, end - start, circles)) {
    for (let j = start; j < end; j++) {
      if (include !== null && !include(j)) continue;
      fillOnePoint(ctx, batch, j);
    }
    return;
  }
  ctx.beginPath();
  let traced = false;
  for (let j = start; j < end; j++) {
    if (include !== null && !include(j)) continue;
    if (circles) {
      traceFilledCircle(ctx, batch.positions[j * 2]!, batch.positions[j * 2 + 1]!, batch.size);
    } else {
      tracePoint(ctx, batch, j);
    }
    traced = true;
  }
  if (traced) ctx.fill();
}

/**
 * Draw palette-indexed points in row order so overlapping translucent marks of
 * different categories blend symmetrically (matching SVG and ggplot2) instead of
 * painting later categories completely over earlier ones.
 */
function drawIndexedPointsInRowOrder(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  themeInk: string,
  resolve: ColorResolver,
  include: ((index: number) => boolean) | null,
  preResolved?: readonly (string | undefined)[],
): void {
  const palette = batch.colorPalette!;
  const indexes = batch.colorIndexes!;
  const resolved: (string | undefined)[] =
    preResolved === undefined ? Array.from({ length: palette.length }) : [...preResolved];
  const fallback = batch.fill === null ? themeInk : resolve(batch.fill);
  let lastFill: string | undefined;
  const n = batch.rowIndex.length;
  for (let j = 0; j < n; j++) {
    if (include !== null && !include(j)) continue;
    const id = indexes[j]!;
    let color = resolved[id];
    if (color === undefined) {
      const raw = palette[id];
      color = raw === undefined ? fallback : resolve(raw);
      resolved[id] = color;
    }
    if (color !== lastFill) {
      ctx.fillStyle = color;
      lastFill = color;
    }
    fillOnePoint(ctx, batch, j);
  }
}

/** Palette-indexed points: row order when translucent; bucketed by color when opaque. */
function drawIndexedColorPoints(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  themeInk: string,
  resolve: ColorResolver,
  include: ((index: number) => boolean) | null,
): void {
  if (ctx.globalAlpha < 1) {
    drawIndexedPointsInRowOrder(ctx, batch, themeInk, resolve, include);
    return;
  }
  const palette = batch.colorPalette!;
  const indexes = batch.colorIndexes!;
  const n = batch.rowIndex.length;
  const buckets: number[][] = Array.from({ length: palette.length }, () => []);
  for (let j = 0; j < n; j++) {
    if (include !== null && !include(j)) continue;
    const id = indexes[j]!;
    (buckets[id] ??= []).push(j);
  }
  const resolvedPalette: (string | undefined)[] = Array.from({ length: palette.length });
  for (let p = 0; p < palette.length; p++) {
    if (buckets[p]!.length === 0) continue;
    const color = resolve(palette[p]!);
    resolvedPalette[p] = color;
    if (colorMayHaveAlpha(color)) {
      drawIndexedPointsInRowOrder(ctx, batch, themeInk, resolve, include, resolvedPalette);
      return;
    }
  }
  for (let p = 0; p < palette.length; p++) {
    const list = buckets[p]!;
    if (list.length === 0) continue;
    fillOpaquePointList(ctx, batch, resolvedPalette[p]!, list);
  }
}

function needsIndividualPaint(batch: PointsBatch): boolean {
  return (
    batch.sizes !== undefined ||
    batch.alphas !== undefined ||
    batch.shapeIndexes !== undefined ||
    batch.shape === "plus" ||
    batch.shape === "cross" ||
    batch.shape === "circle-open"
  );
}

function drawIndividualPoints(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  themeInk: string,
  resolve: ColorResolver,
  include: ((index: number) => boolean) | null,
): void {
  const baseAlpha = ctx.globalAlpha;
  for (let j = 0; j < batch.rowIndex.length; j++) {
    if (include !== null && !include(j)) continue;
    const style = resolvePointMark(batch, j, themeInk);
    ctx.globalAlpha = baseAlpha * style.alpha;
    ctx.beginPath();
    traceGeometry(ctx, style.geometry);
    if (style.geometry.mode === "stroke") {
      ctx.strokeStyle = resolve(style.fill);
      ctx.lineWidth = style.geometry.strokeWidth;
      ctx.stroke();
    } else {
      ctx.fillStyle = resolve(style.fill);
      ctx.fill();
    }
  }
  ctx.globalAlpha = baseAlpha;
}

function drawSingleColorPoints(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  themeInk: string,
  resolve: ColorResolver,
  include: ((index: number) => boolean) | null,
): void {
  const resolvedColor = batch.fill === null ? themeInk : resolve(batch.fill);
  fillPointRange(ctx, batch, resolvedColor, 0, batch.rowIndex.length, include);
}

type PointColorBuckets = {
  uniqueColors: string[];
  indicesByColor: Map<string, number[]>;
  highCardinality: boolean;
};

function bucketPointColors(
  batch: PointsBatch,
  themeInk: string,
  include: ((index: number) => boolean) | null,
): PointColorBuckets {
  const uniqueColors: string[] = [];
  const indicesByColor = new Map<string, number[]>();
  let highCardinality = false;
  for (let j = 0; j < batch.rowIndex.length; j++) {
    const color = batch.colors![j] ?? batch.fill ?? themeInk;
    let list = indicesByColor.get(color);
    if (list === undefined) {
      list = [];
      indicesByColor.set(color, list);
      uniqueColors.push(color);
      if (uniqueColors.length > 64) {
        highCardinality = true;
        break;
      }
    }
    if (include === null || include(j)) list.push(j);
  }
  return { uniqueColors, indicesByColor, highCardinality };
}

function drawColorsInRowOrder(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  themeInk: string,
  resolve: ColorResolver,
  include: ((index: number) => boolean) | null,
  preResolved?: ReadonlyMap<string, string>,
): void {
  const resolved = new Map<string, string>(preResolved);
  let lastFill: string | undefined;
  const n = batch.rowIndex.length;
  for (let j = 0; j < n; j++) {
    if (include !== null && !include(j)) continue;
    const raw = batch.colors![j] ?? batch.fill ?? themeInk;
    let color = resolved.get(raw);
    if (color === undefined) {
      color = resolve(raw);
      resolved.set(raw, color);
    }
    if (color !== lastFill) {
      ctx.fillStyle = color;
      lastFill = color;
    }
    fillOnePoint(ctx, batch, j);
  }
}

function drawBucketedPointColors(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  themeInk: string,
  resolve: ColorResolver,
  buckets: PointColorBuckets,
  include: ((index: number) => boolean) | null,
): void {
  const resolvedColors = new Map<string, string>();
  for (const raw of buckets.uniqueColors) {
    if (buckets.indicesByColor.get(raw)!.length === 0) continue;
    const color = resolve(raw);
    resolvedColors.set(raw, color);
    if (colorMayHaveAlpha(color)) {
      drawColorsInRowOrder(ctx, batch, themeInk, resolve, include, resolvedColors);
      return;
    }
  }
  for (const raw of buckets.uniqueColors) {
    const list = buckets.indicesByColor.get(raw)!;
    if (list.length === 0) continue;
    fillOpaquePointList(ctx, batch, resolvedColors.get(raw)!, list);
  }
}

function drawPointColorRuns(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  themeInk: string,
  resolve: ColorResolver,
  include: ((index: number) => boolean) | null,
): void {
  const n = batch.rowIndex.length;
  let runStart = 0;
  while (runStart < n) {
    const color = batch.colors![runStart] ?? batch.fill ?? themeInk;
    let runEnd = runStart + 1;
    while (runEnd < n && (batch.colors![runEnd] ?? batch.fill ?? themeInk) === color) runEnd++;
    fillPointRange(ctx, batch, resolve(color), runStart, runEnd, include);
    runStart = runEnd;
  }
}

function drawColoredPoints(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  themeInk: string,
  resolve: ColorResolver,
  include: ((index: number) => boolean) | null,
): void {
  if (ctx.globalAlpha < 1) {
    drawColorsInRowOrder(ctx, batch, themeInk, resolve, include);
    return;
  }
  const buckets = bucketPointColors(batch, themeInk, include);
  if (buckets.highCardinality) {
    drawPointColorRuns(ctx, batch, themeInk, resolve, include);
  } else {
    drawBucketedPointColors(ctx, batch, themeInk, resolve, buckets, include);
  }
}

export function drawPoints(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  theme: ThemeTokens,
  resolve: ColorResolver,
): void {
  const themeInk = resolve(themeVar("ink", theme));
  if (needsIndividualPaint(batch)) {
    drawIndividualPoints(ctx, batch, themeInk, resolve, null);
    return;
  }
  if (batch.colorIndexes !== undefined && batch.colorPalette !== undefined) {
    drawIndexedColorPoints(ctx, batch, themeInk, resolve, null);
    return;
  }
  if (batch.colors === undefined) {
    drawSingleColorPoints(ctx, batch, themeInk, resolve, null);
    return;
  }
  drawColoredPoints(ctx, batch, themeInk, resolve, null);
}

export function drawPointsSubset(
  ctx: CanvasRenderingContext2D,
  batch: PointsBatch,
  theme: ThemeTokens,
  resolve: ColorResolver,
  mask: PrimitiveFocusMask,
  focused: boolean,
): void {
  const includes = (index: number) => maskIncludes(mask, index) === focused;
  const themeInk = resolve(themeVar("ink", theme));
  if (needsIndividualPaint(batch)) {
    drawIndividualPoints(ctx, batch, themeInk, resolve, includes);
    return;
  }
  if (batch.colorIndexes !== undefined && batch.colorPalette !== undefined) {
    drawIndexedColorPoints(ctx, batch, themeInk, resolve, includes);
    return;
  }
  if (batch.colors === undefined) {
    drawSingleColorPoints(ctx, batch, themeInk, resolve, includes);
    return;
  }
  drawColoredPoints(ctx, batch, themeInk, resolve, includes);
}
