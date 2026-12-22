/**
 * Pack glyph buffers into a GlyphsBatch.
 */
import type { GlyphsBatch } from "../scene.js";
import { FONT_METRICS } from "../layout/font-metrics.js";
import { MetricsTableMeasurer } from "../layout/measure.js";

import {
  constantStyle,
  mappedPaintVector,
  numericStyleVector,
  type ResolvedStyleScales,
} from "./geometry-style.js";
import type { LayerFrame, ResolvedColorScale } from "./types.js";
import { DEFAULT_TEXT_SIZE } from "./geometry-shared.js";
import type { EmittedGlyphs } from "./geometry-glyphs-rows.js";

const DEFAULT_LABEL_PADDING = 3;
const DEFAULT_LABEL_RADIUS = 3;
const DEFAULT_LABEL_STROKE_WIDTH = 0.5;

const measurer = new MetricsTableMeasurer(FONT_METRICS);

function attachGlyphBoxes(input: {
  batch: GlyphsBatch;
  frame: LayerFrame;
  emitted: EmittedGlyphs;
  sizes: Float32Array | undefined;
  fontSize: number;
  params: {
    padding?: number;
    radius?: number;
    linewidth?: number;
  };
  withBox: boolean;
  wantsColors: boolean;
  fill: ResolvedColorScale | null;
}): void {
  const { batch, frame, emitted, sizes, fontSize, params, withBox, wantsColors, fill } = input;
  const { binding } = frame;
  const padding = params.padding ?? DEFAULT_LABEL_PADDING;
  const boxWidths = new Float32Array(emitted.kept);
  const boxHeights = new Float32Array(emitted.kept);
  for (let j = 0; j < emitted.kept; j++) {
    const sz = sizes?.[j] ?? fontSize;
    const text = emitted.texts[j]!;
    boxWidths[j] = measurer.measureWidth(text, sz) + 2 * padding;
    boxHeights[j] = measurer.measureHeight(sz) + 2 * padding;
  }
  batch.boxWidths = boxWidths;
  batch.boxHeights = boxHeights;
  batch.boxPadding = padding;
  if (!withBox) return;
  batch.boxRadius = params.radius ?? DEFAULT_LABEL_RADIUS;
  batch.boxStrokeWidth = params.linewidth ?? DEFAULT_LABEL_STROKE_WIDTH;
  batch.boxStroke = binding.color.constant;
  if (wantsColors && emitted.colors !== null) batch.boxStrokes = emitted.colors;
  const wantsFills =
    fill !== null && (frame.fillValues !== null || binding.fill.scaledConstant !== null);
  if (wantsFills && fill !== null) {
    batch.boxFills = mappedPaintVector(frame, "fill", fill, emitted.styleRows);
    batch.boxFill = null;
  } else {
    batch.boxFill = binding.fill.constant;
  }
}

function attachRepelAnchors(
  batch: GlyphsBatch,
  frame: LayerFrame,
  positions: Float32Array,
  dx: number | undefined,
  dy: number | undefined,
): void {
  if (
    frame.binding.layer?.position !== "repel" ||
    frame.binding.layer.positionParams?.leader !== true
  ) {
    return;
  }
  const anchors = positions.slice();
  for (let i = 0; i < anchors.length; i += 2) {
    anchors[i] = anchors[i]! - (dx ?? 0);
    anchors[i + 1] = anchors[i + 1]! - (dy ?? 0);
  }
  batch.repelAnchors = anchors;
}

export function packGlyphsBatch(input: {
  frame: LayerFrame;
  emitted: EmittedGlyphs;
  wantsColors: boolean;
  styles: ResolvedStyleScales;
  params: {
    anchor?: "start" | "middle" | "end";
    size?: number;
    dx?: number;
    dy?: number;
    alpha?: number;
    padding?: number;
    radius?: number;
    linewidth?: number;
    halo?: boolean;
    haloWidth?: number;
    haloColor?: string;
  };
  /** When true, attach label background box fields (geom_label / geom_sf_label). */
  withBox?: boolean;
  fill?: ResolvedColorScale | null;
}): GlyphsBatch | null {
  const { frame, emitted, wantsColors, styles, params, withBox = false, fill = null } = input;
  if (emitted.kept === 0) return null;
  const { binding } = frame;
  const fontSize =
    typeof binding.size?.constant === "number"
      ? binding.size.constant
      : (params.size ?? DEFAULT_TEXT_SIZE);
  const batch: GlyphsBatch = {
    kind: "glyphs",
    layerIndex: binding.index,
    panelIndex: 0,
    positions: emitted.positions,
    rowIndex: emitted.rowIndex,
    texts: emitted.texts,
    color: binding.color.constant,
    size: fontSize,
    anchor: params.anchor ?? "middle",
    alpha: constantStyle(binding, params, "alpha", 1),
  };
  attachRepelAnchors(batch, frame, emitted.positions, params.dx, params.dy);

  const sizes =
    binding.size === undefined
      ? undefined
      : numericStyleVector(frame, "size", emitted.styleRows, styles);
  const alphas =
    binding.alpha === undefined
      ? undefined
      : numericStyleVector(frame, "alpha", emitted.styleRows, styles);
  if (sizes !== undefined) batch.sizes = sizes;
  if (alphas !== undefined) {
    batch.alpha = 1;
    batch.alphas = alphas;
  }
  if (wantsColors && emitted.colors !== null) batch.colors = emitted.colors;
  if (params.halo === true) {
    batch.halo = true;
    if (params.haloWidth !== undefined) batch.haloWidth = params.haloWidth;
    if (params.haloColor !== undefined) batch.haloColor = params.haloColor;
  }

  // Inspect hover/pin chrome and hit AABB need measured text boxes. Visual
  // label fill/stroke stays opt-in via withBox (geom_label).
  attachGlyphBoxes({
    batch,
    frame,
    emitted,
    sizes,
    fontSize,
    params,
    withBox,
    wantsColors,
    fill,
  });

  return batch;
}
