/**
 * The SVG elements of one batch as plain data.
 *
 * Batch.svelte writes them as one text for the first draw, and after that changes only the
 * attributes that differ. A template element for each mark costs about five times more.
 */
import type {
  BatchInteractionMask,
  GeometryBatch,
  PointShapeGeometry,
  ThemeTokens,
} from "@ggts-sh/core";
import {
  pathData,
  pointShapeGeometry,
  pointShapePathD,
  resolveGlyphHalo,
  resolveGlyphMark,
  resolvePathMark,
  resolvePointMark,
  resolveRectMark,
  resolveSegmentMark,
  themeVar,
} from "@ggts-sh/core";

type Batch<K extends GeometryBatch["kind"]> = Extract<GeometryBatch, { kind: K }>;

/** The value undefined means that the element does not have the attribute. */
export type Attributes = Readonly<Record<string, string | number | boolean | undefined>>;

/** One element of a mark. A label has up to three: its leader line, its box, and its text. */
export interface MarkElement {
  /** Index of the mark in the batch. Marks without an element have a gap here. */
  index: number;
  tag: "circle" | "line" | "path" | "rect" | "text";
  attributes: Attributes;
  alpha: number;
  text?: string;
}

/** Keyboard-focus cap: point marks become focusable tooltip targets only
 *  up to this many marks per batch (a11y pass; beyond it, the canvas-style
 *  data-table strategy is the documented alternative). */
const FOCUSABLE_LIMIT = 100;

const NO_ROW = 0xffffffff;

const styleNumber = (value: number): number => Math.round(value * 1_000_000) / 1_000_000;
const dasharray = (dash: readonly number[]): string | undefined =>
  dash.length === 0 ? undefined : dash.join(" ");

/** Panel-local box origin for a glyph anchor + box size (geom_label).
 *  Local twin of packages/core labelBoxOrigin — keep private; no new
 *  public core export for a Svelte-scene paint parity fix. */
function labelBoxOrigin(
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

/** The element of a point shape, without the attributes that every shape has. */
function pointShapeElement(
  geometry: PointShapeGeometry,
  color: string,
): Pick<MarkElement, "tag" | "attributes"> {
  if (geometry.kind === "rect") {
    const { x, y, width, height } = geometry;
    return { tag: "rect", attributes: { x, y, width, height, fill: color } };
  }
  const paint =
    geometry.mode === "stroke"
      ? { fill: "none", stroke: color, "stroke-width": geometry.strokeWidth }
      : { fill: color };
  if (geometry.kind === "circle") {
    const { cx, cy, r } = geometry;
    return { tag: "circle", attributes: { cx, cy, r, ...paint } };
  }
  return { tag: "path", attributes: { d: pointShapePathD(geometry), ...paint } };
}

function pointElements(
  batch: Batch<"points">,
  theme: ThemeTokens,
  focusable: boolean,
  markLabel: ((row: number) => string) | undefined,
): MarkElement[] {
  const ink = themeVar("ink", theme);
  const n = batch.rowIndex.length;
  return Array.from({ length: n }, (_, index) => {
    const style = resolvePointMark(batch, index, ink);
    // Build the geometry with the rounded size, so that the path has the same numbers.
    const geometry = pointShapeGeometry(
      style.shape,
      batch.positions[index * 2]!,
      batch.positions[index * 2 + 1]!,
      styleNumber(style.size),
    );
    const row = batch.rowIndex[index]!;
    const { tag, attributes } = pointShapeElement(geometry, style.fill);
    return {
      index,
      tag,
      attributes: {
        class: `gg-shape-${style.shape}`,
        ...attributes,
        ...(focusable &&
          n <= FOCUSABLE_LIMIT &&
          row !== NO_ROW && {
            tabindex: 0,
            role: "img",
            "aria-label": markLabel?.(row) ?? `data point ${row + 1}`,
            "data-gg-layer": batch.layerIndex,
            "data-gg-row": row,
          }),
      },
      alpha: styleNumber(style.alpha),
    };
  });
}

function pathElements(batch: Batch<"paths">, theme: ThemeTokens): MarkElement[] {
  const themeColors = { ink: themeVar("ink", theme), accent: themeVar("accent", theme) };
  const out: MarkElement[] = [];
  for (let index = 0; index < batch.pathOffsets.length - 1; index++) {
    const d = pathData(
      batch.positions,
      batch.pathOffsets[index]!,
      batch.pathOffsets[index + 1]!,
      batch.curve,
      batch.closed === true,
      batch.ringStarts,
    );
    if (d === "") continue;
    const style = resolvePathMark(batch, index, themeColors);
    out.push({
      index,
      tag: "path",
      attributes: {
        d,
        fill: style.fill,
        // Even-odd for polygon holes (#809 phase 4); undefined = SVG default nonzero.
        "fill-rule": batch.fillRule,
        stroke: style.stroke,
        ...(style.stroke !== "none" && {
          "stroke-width": styleNumber(style.width),
          "stroke-dasharray": dasharray(style.dash),
          "stroke-linejoin": style.linejoin,
          "stroke-linecap": style.linecap,
        }),
      },
      alpha: styleNumber(style.alpha),
    });
  }
  return out;
}

function rectElements(batch: Batch<"rects">, theme: ThemeTokens): MarkElement[] {
  const themeColors = {
    accent: themeVar("accent", theme),
    paper: themeVar("paper", theme),
    ink: themeVar("ink", theme),
  };
  return Array.from({ length: batch.rects.length / 4 }, (_, index) => {
    const style = resolveRectMark(batch, index, themeColors);
    return {
      index,
      tag: "rect",
      attributes: {
        x: batch.rects[index * 4]!,
        y: batch.rects[index * 4 + 1]!,
        width: batch.rects[index * 4 + 2]!,
        height: batch.rects[index * 4 + 3]!,
        fill: style.fill,
        ...(style.stroke !== undefined && {
          stroke: style.stroke,
          "stroke-width": style.strokeWidth,
          "stroke-dasharray": dasharray(style.dash),
        }),
      },
      alpha: styleNumber(style.alpha),
    };
  });
}

function segmentElements(batch: Batch<"segments">, theme: ThemeTokens): MarkElement[] {
  const ink = themeVar("ink", theme);
  const { renderPositions, renderPathOffsets, segments } = batch;
  return Array.from({ length: segments.length / 4 }, (_, index) => {
    const mark = resolveSegmentMark(batch, index, ink);
    const alpha = styleNumber(mark.alpha);
    const paint = {
      stroke: mark.stroke,
      "stroke-width": styleNumber(mark.width),
      "stroke-dasharray": dasharray(mark.dash),
      // Only the segment geom sets a linecap; the rule geom leaves it undefined.
      "stroke-linecap": mark.linecap,
    };
    if (renderPositions !== undefined && renderPathOffsets !== undefined) {
      const [start, end] = [renderPathOffsets[index]!, renderPathOffsets[index + 1]!];
      const d = pathData(renderPositions, start, end, "linear");
      return { index, tag: "path", attributes: { d, fill: "none", ...paint }, alpha };
    }
    const ends = {
      x1: segments[index * 4]!,
      y1: segments[index * 4 + 1]!,
      x2: segments[index * 4 + 2]!,
      y2: segments[index * 4 + 3]!,
    };
    return { index, tag: "line", attributes: { ...ends, ...paint }, alpha };
  });
}

/** The line from a moved label to its anchor; undefined when the label did not move. */
function leaderAttributes(
  batch: Batch<"glyphs">,
  index: number,
  color: string,
): Attributes | undefined {
  const x1 = batch.repelAnchors?.[index * 2];
  const y1 = batch.repelAnchors?.[index * 2 + 1];
  if (x1 === undefined || y1 === undefined) return undefined;
  const x2 = batch.positions[index * 2]!;
  const y2 = batch.positions[index * 2 + 1]!;
  if (Math.hypot(x2 - x1, y2 - y1) <= 0.5) return undefined;
  return {
    class: "gg-repel-leader",
    x1,
    y1,
    x2,
    y2,
    stroke: batch.leaderColor ?? color,
    "stroke-width": batch.leaderWidth ?? 1,
    "shape-rendering": "crispEdges",
    "vector-effect": "non-scaling-stroke",
  };
}

/** The box behind a label; undefined for plain text. */
function labelBoxAttributes(
  batch: Batch<"glyphs">,
  index: number,
  theme: ThemeTokens,
): Attributes | undefined {
  // Measured extents alone do not paint a box (geom_text measures for
  // inspect hover/hit). Visual chrome is geom_label / sf_label only —
  // parity with packages/core render-svg-marks renderGlyphs.
  const { boxRadius, boxFill, boxFills, boxStroke, boxStrokes } = batch;
  const chrome = [boxRadius, boxFill, boxFills, boxStroke, boxStrokes];
  const width = batch.boxWidths?.[index];
  const height = batch.boxHeights?.[index];
  if (width === undefined || height === undefined) return undefined;
  if (chrome.every((value) => value === undefined)) return undefined;
  const origin = labelBoxOrigin(
    batch.positions[index * 2]!,
    batch.positions[index * 2 + 1]!,
    width,
    height,
    batch.anchor,
    batch.boxPadding ?? 0,
  );
  const radius = styleNumber(boxRadius ?? 0);
  return {
    x: styleNumber(origin.x),
    y: styleNumber(origin.y),
    width: styleNumber(width),
    height: styleNumber(height),
    rx: radius,
    ry: radius,
    fill: boxFills?.[index] ?? boxFill ?? themeVar("paper", theme),
    stroke: boxStrokes?.[index] ?? boxStroke ?? themeVar("ink", theme),
    "stroke-width": styleNumber(batch.boxStrokeWidth ?? 0.5),
  };
}

function glyphElements(batch: Batch<"glyphs">, theme: ThemeTokens): MarkElement[] {
  const ink = themeVar("ink", theme);
  const halo = resolveGlyphHalo(batch, theme);
  return batch.texts.flatMap((text, index) => {
    const mark = resolveGlyphMark(batch, index, ink);
    const alpha = styleNumber(mark.alpha);
    const parts: MarkElement[] = [];
    const leader = leaderAttributes(batch, index, mark.fill);
    if (leader !== undefined) parts.push({ index, tag: "line", attributes: leader, alpha });
    const box = labelBoxAttributes(batch, index, theme);
    if (box !== undefined) parts.push({ index, tag: "rect", attributes: box, alpha });
    const attributes = {
      x: batch.positions[index * 2]!,
      y: batch.positions[index * 2 + 1]!,
      dy: "0.32em",
      fill: mark.fill,
      ...(halo !== undefined && {
        "paint-order": "stroke",
        "stroke-linejoin": "round",
        stroke: halo.stroke,
        "stroke-width": halo.width,
      }),
      "font-size": styleNumber(mark.size),
    };
    parts.push({ index, tag: "text", attributes, alpha, text });
    return parts;
  });
}

/** The elements of a batch in the order of the data. */
export function markElements(
  batch: GeometryBatch,
  theme: ThemeTokens,
  focusable: boolean,
  markLabel: ((row: number) => string) | undefined,
): MarkElement[] {
  switch (batch.kind) {
    case "points":
      return pointElements(batch, theme, focusable, markLabel);
    case "paths":
      return pathElements(batch, theme);
    case "rects":
      return rectElements(batch, theme);
    case "segments":
      return segmentElements(batch, theme);
    default:
      return glyphElements(batch, theme);
  }
}

/** The attributes of a mark that depend on the interaction. */
export function focusAttributes(
  { index, alpha, attributes }: MarkElement,
  mask: BatchInteractionMask | null,
  theme: ThemeTokens,
): Attributes {
  const focused = mask?.isFocused(index);
  const opacity = focused === false ? alpha * theme.interactionMuted : alpha;
  return {
    opacity: opacity === 1 ? undefined : opacity,
    "data-gg-focused": attributes["class"] === "gg-repel-leader" ? undefined : focused,
  };
}

const ESCAPES: Record<string, string> = { "&": "&amp;", '"': "&quot;", "<": "&lt;" };
const escapeText = (text: string): string => text.replaceAll(/[&"<]/g, (char) => ESCAPES[char]!);

function attributesText(attributes: Attributes): string {
  let out = "";
  for (const name in attributes) {
    const value = attributes[name];
    if (value === undefined) continue;
    out += ` ${name}="${typeof value === "string" ? escapeText(value) : value}"`;
  }
  return out;
}

/** The SVG text of elements in the order of the list. */
export function elementsText(
  elements: readonly MarkElement[],
  mask: BatchInteractionMask | null,
  theme: ThemeTokens,
): string {
  let out = "";
  for (const element of elements) {
    const { tag, attributes, text = "" } = element;
    const focus = attributesText(focusAttributes(element, mask, theme));
    out += `<${tag}${attributesText(attributes)}${focus}>${escapeText(text)}</${tag}>`;
  }
  return out;
}
