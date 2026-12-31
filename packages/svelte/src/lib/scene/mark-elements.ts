/**
 * The SVG elements of one batch as plain data.
 *
 * Batch.svelte writes them as one text for the first draw, and after that changes only the
 * attributes that differ. A template element for each mark costs about five times more.
 */
import type { PointShapeGeometry } from "@ggts-sh/core/internal";
import type { BatchInteractionMask, GeometryBatch, ThemeTokens } from "@ggts-sh/core";
import {
  dashString,
  escapeXML,
  formatFocusOpacity,
  labelBoxOrigin,
  paintFill,
  paintStroke,
  paintsGlyphBoxes,
  pathData,
  pointShapeGeometry,
  pointShapePathD,
  px,
  resolveGlyphHalo,
  resolveGlyphMark,
  resolvePathMark,
  resolvePointMark,
  resolveRectMark,
  resolveSegmentMark,
  themeVar,
} from "@ggts-sh/core/internal";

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

/** The element of a point shape, without the attributes that every shape has. */
function pointShapeElement(
  geometry: PointShapeGeometry,
  color: string,
): Pick<MarkElement, "tag" | "attributes"> {
  if (geometry.kind === "rect") {
    const { x, y, width, height } = geometry;
    return {
      tag: "rect",
      attributes: { x: px(x), y: px(y), width: px(width), height: px(height), fill: color },
    };
  }
  const paint =
    geometry.mode === "stroke"
      ? { fill: "none", stroke: color, "stroke-width": px(geometry.strokeWidth) }
      : { fill: color };
  if (geometry.kind === "circle") {
    const { cx, cy, r } = geometry;
    return { tag: "circle", attributes: { cx: px(cx), cy: px(cy), r: px(r), ...paint } };
  }
  return { tag: "path", attributes: { d: pointShapePathD(geometry, px), ...paint } };
}

function pointElements(batch: Batch<"points">, theme: ThemeTokens): MarkElement[] {
  const ink = themeVar("ink", theme);
  const n = batch.rowIndex.length;
  return Array.from({ length: n }, (_, index) => {
    const style = resolvePointMark(batch, index, ink);
    const geometry = pointShapeGeometry(
      style.shape,
      batch.positions[index * 2]!,
      batch.positions[index * 2 + 1]!,
      style.size,
    );
    const { tag, attributes } = pointShapeElement(geometry, style.fill);
    return {
      index,
      tag,
      attributes: {
        class: `gg-shape-${style.shape}`,
        ...attributes,
      },
      alpha: batch.alphas === undefined ? 1 : style.alpha,
    };
  });
}

function pathElements(batch: Batch<"paths">, theme: ThemeTokens, idScope: string): MarkElement[] {
  const isArea = batch.fills !== undefined;
  const themeColors = { ink: themeVar("ink", theme), accent: themeVar("accent", theme) };
  const fillRule =
    isArea && (batch.fillRule === "evenodd" || batch.fillRule === "nonzero")
      ? batch.fillRule
      : undefined;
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
    const fill = isArea
      ? paintFill(
          style.fill === "none" ? themeColors.accent : style.fill,
          batch.fillPaint,
          "full",
          idScope,
        )
      : "none";
    const stroke = isArea
      ? style.stroke === "none"
        ? "none"
        : paintStroke(style.stroke, batch.strokePaint, "full", idScope)
      : paintStroke(
          style.stroke === "none" ? themeColors.ink : style.stroke,
          batch.strokePaint,
          "full",
          idScope,
        );
    out.push({
      index,
      tag: "path",
      attributes: {
        d,
        fill,
        // Even-odd for polygon holes (#809 phase 4); undefined = SVG default nonzero.
        "fill-rule": fillRule,
        stroke,
        ...(stroke !== "none" && {
          "stroke-width": px(style.width),
          "stroke-dasharray": dashString(style.dash),
          "stroke-linejoin": style.linejoin,
          "stroke-linecap": style.linecap,
        }),
      },
      alpha: batch.alphas === undefined ? 1 : style.alpha,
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
        x: px(batch.rects[index * 4]!),
        y: px(batch.rects[index * 4 + 1]!),
        width: px(batch.rects[index * 4 + 2]!),
        height: px(batch.rects[index * 4 + 3]!),
        fill: style.fill,
        ...(style.stroke !== undefined && {
          stroke: style.stroke,
          "stroke-width": px(style.strokeWidth),
          "stroke-dasharray": dashString(style.dash),
        }),
      },
      alpha: batch.alphas === undefined ? 1 : style.alpha,
    };
  });
}

function segmentElements(
  batch: Batch<"segments">,
  theme: ThemeTokens,
  idScope: string,
): MarkElement[] {
  const ink = themeVar("ink", theme);
  const { renderPositions, renderPathOffsets, segments } = batch;
  return Array.from({ length: segments.length / 4 }, (_, index) => {
    const mark = resolveSegmentMark(batch, index, ink);
    const alpha = batch.alphas === undefined ? 1 : mark.alpha;
    const paint = {
      stroke: paintStroke(mark.stroke, batch.strokePaint, "full", idScope),
      "stroke-width": px(mark.width),
      "stroke-dasharray": dashString(mark.dash),
      // Only the segment geom sets a linecap; the rule geom leaves it undefined.
      "stroke-linecap": mark.linecap,
    };
    if (renderPositions !== undefined && renderPathOffsets !== undefined) {
      const [start, end] = [renderPathOffsets[index]!, renderPathOffsets[index + 1]!];
      const d = pathData(renderPositions, start, end, "linear");
      return { index, tag: "path", attributes: { d, fill: "none", ...paint }, alpha };
    }
    const ends = {
      x1: px(segments[index * 4]!),
      y1: px(segments[index * 4 + 1]!),
      x2: px(segments[index * 4 + 2]!),
      y2: px(segments[index * 4 + 3]!),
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
    x1: px(x1),
    y1: px(y1),
    x2: px(x2),
    y2: px(y2),
    stroke: batch.leaderColor ?? color,
    "stroke-width": px(batch.leaderWidth ?? 1),
    "shape-rendering": "crispEdges",
    "vector-effect": "non-scaling-stroke",
  };
}

/** The box behind a label; undefined for plain text or short extent vectors. */
function labelBoxAttributes(
  batch: Batch<"glyphs">,
  index: number,
  theme: ThemeTokens,
): Attributes | undefined {
  const width = batch.boxWidths?.[index];
  const height = batch.boxHeights?.[index];
  if (width === undefined || height === undefined) return undefined;
  const origin = labelBoxOrigin(
    batch.positions[index * 2]!,
    batch.positions[index * 2 + 1]!,
    width,
    height,
    batch.anchor,
    batch.boxPadding ?? 0,
  );
  const radius = px(batch.boxRadius ?? 0);
  return {
    x: px(origin.x),
    y: px(origin.y),
    width: px(width),
    height: px(height),
    rx: radius,
    ry: radius,
    fill: batch.boxFills?.[index] ?? batch.boxFill ?? themeVar("paper", theme),
    stroke: batch.boxStrokes?.[index] ?? batch.boxStroke ?? themeVar("ink", theme),
    "stroke-width": px(batch.boxStrokeWidth ?? 0.5),
  };
}

function glyphElements(batch: Batch<"glyphs">, theme: ThemeTokens): MarkElement[] {
  const ink = themeVar("ink", theme);
  const halo = resolveGlyphHalo(batch, theme);
  const hasBox = paintsGlyphBoxes(batch);
  return batch.texts.flatMap((text, index) => {
    const mark = resolveGlyphMark(batch, index, ink);
    const alpha = batch.alphas === undefined ? 1 : mark.alpha;
    const parts: MarkElement[] = [];
    const leader = leaderAttributes(batch, index, mark.fill);
    if (leader !== undefined) parts.push({ index, tag: "line", attributes: leader, alpha });
    if (hasBox) {
      const box = labelBoxAttributes(batch, index, theme);
      if (box !== undefined) parts.push({ index, tag: "rect", attributes: box, alpha });
    }
    const attributes: Attributes = {
      x: px(batch.positions[index * 2]!),
      y: px(batch.positions[index * 2 + 1]!),
      dy: "0.32em",
      fill: mark.fill,
      ...(halo !== undefined && {
        "paint-order": "stroke",
        "stroke-linejoin": "round",
        stroke: halo.stroke,
        "stroke-width": px(halo.width),
      }),
      ...(batch.sizes !== undefined && { "font-size": px(mark.size) }),
    };
    parts.push({ index, tag: "text", attributes, alpha, text });
    return parts;
  });
}

/** The elements of a batch in the order of the data. */
export function markElements(
  batch: GeometryBatch,
  theme: ThemeTokens,
  idScope = "",
): MarkElement[] {
  switch (batch.kind) {
    case "points":
      return pointElements(batch, theme);
    case "paths":
      return pathElements(batch, theme, idScope);
    case "rects":
      return rectElements(batch, theme);
    case "segments":
      return segmentElements(batch, theme, idScope);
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
  return {
    opacity: formatFocusOpacity(alpha, focused, theme.interactionMuted),
    "data-gg-focused": attributes["class"] === "gg-repel-leader" ? undefined : focused,
  };
}

function attributesText(attributes: Attributes): string {
  let out = "";
  for (const name in attributes) {
    const value = attributes[name];
    if (value === undefined) continue;
    out += ` ${name}="${typeof value === "string" ? escapeXML(value) : value}"`;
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
    out += `<${tag}${attributesText(attributes)}${focus}>${escapeXML(text)}</${tag}>`;
  }
  return out;
}
