import type { RuleParams } from "@ggts-sh/spec";

import { FONT_METRICS } from "../layout/font-metrics.js";
import { MetricsTableMeasurer } from "../layout/measure.js";
import type { GlyphsBatch, SegmentsBatch } from "../scene.js";

import { DEFAULT_TEXT_SIZE } from "./geometry-shared.js";
import type { LayerFrame } from "./types.js";

const measurer = new MetricsTableMeasurer(FONT_METRICS);
const DEFAULT_LABEL_OFFSET = 4;

type LabelPlacement = {
  x: number;
  y: number;
  anchor: GlyphsBatch["anchor"];
};

function horizontalPlacement(
  lineY: number,
  align: NonNullable<RuleParams["labelAlign"]>,
  offset: number,
  textWidth: number,
  textHeight: number,
  panelWidth: number,
  panelHeight: number,
): LabelPlacement {
  const anchor = align === "center" ? "middle" : align;
  const fraction = align === "start" ? 0 : align === "center" ? 0.5 : 1;
  let x = panelWidth * fraction;
  if (textWidth <= panelWidth) {
    const left = anchor === "start" ? x : anchor === "end" ? x - textWidth : x - textWidth / 2;
    x -= Math.min(0, left);
    const right = anchor === "start" ? x + textWidth : anchor === "end" ? x : x + textWidth / 2;
    x -= Math.max(0, right - panelWidth);
  } else {
    x = 0;
  }

  const above = lineY - offset - textHeight / 2;
  const below = lineY + offset + textHeight / 2;
  let y: number;
  if (textHeight >= panelHeight) y = panelHeight / 2;
  else if (above >= textHeight / 2) y = above;
  else if (below <= panelHeight - textHeight / 2) y = below;
  else y = Math.max(textHeight / 2, Math.min(above, panelHeight - textHeight / 2));
  return { x, y, anchor: textWidth > panelWidth ? "start" : anchor };
}

function verticalPlacement(
  lineX: number,
  align: NonNullable<RuleParams["labelAlign"]>,
  offset: number,
  textWidth: number,
  textHeight: number,
  panelWidth: number,
  panelHeight: number,
): LabelPlacement {
  const fraction = align === "start" ? 0 : align === "center" ? 0.5 : 1;
  const y =
    textHeight >= panelHeight
      ? panelHeight / 2
      : textHeight / 2 + (panelHeight - textHeight) * fraction;
  let anchor: LabelPlacement["anchor"] = "start";
  let x = lineX + offset;
  if (x + textWidth > panelWidth) {
    anchor = "end";
    x = lineX - offset;
  }
  if (textWidth <= panelWidth) {
    x =
      anchor === "start"
        ? Math.max(0, Math.min(x, panelWidth - textWidth))
        : Math.max(textWidth, Math.min(x, panelWidth));
  } else {
    anchor = "start";
    x = 0;
  }
  return { x, y, anchor };
}

/** Build presentation text from final screen-space annotation rule segments. */
export function annotationRuleLabelBatches(
  frame: LayerFrame,
  segments: SegmentsBatch,
  panelWidth: number,
  panelHeight: number,
): GlyphsBatch[] {
  const params = (frame.binding.layer.params ?? {}) as RuleParams;
  const label = params.label;
  if (frame.binding.ruleForm !== "annotation" || label === undefined || label.length === 0) {
    return [];
  }

  const offset = params.labelOffset ?? DEFAULT_LABEL_OFFSET;
  const textWidth = measurer.measureWidth(label, DEFAULT_TEXT_SIZE);
  const textHeight = measurer.measureHeight(DEFAULT_TEXT_SIZE);
  const out: GlyphsBatch[] = [];
  for (let i = 0; i < segments.segments.length; i += 4) {
    const x1 = segments.segments[i]!;
    const y1 = segments.segments[i + 1]!;
    const x2 = segments.segments[i + 2]!;
    const y2 = segments.segments[i + 3]!;
    const vertical = Math.abs(x2 - x1) <= Math.abs(y2 - y1);
    const align = params.labelAlign ?? (vertical ? "start" : "end");
    const placement = vertical
      ? verticalPlacement(x1, align, offset, textWidth, textHeight, panelWidth, panelHeight)
      : horizontalPlacement(y1, align, offset, textWidth, textHeight, panelWidth, panelHeight);
    const batch: GlyphsBatch = {
      kind: "glyphs",
      layerIndex: segments.layerIndex,
      panelIndex: segments.panelIndex,
      positions: Float32Array.of(placement.x, placement.y),
      rowIndex: segments.rowIndex.slice(i / 4, i / 4 + 1),
      texts: [label],
      color: segments.strokes?.[i / 4] ?? segments.stroke,
      size: DEFAULT_TEXT_SIZE,
      candidates: false,
      anchor: placement.anchor,
      alpha: segments.alphas === undefined ? segments.alpha : 1,
      boxWidths: Float32Array.of(textWidth),
      boxHeights: Float32Array.of(textHeight),
    };
    if (segments.alphas !== undefined) {
      batch.alphas = segments.alphas.slice(i / 4, i / 4 + 1);
    }
    if (params.halo === true || typeof params.halo === "string") {
      batch.halo = true;
      if (typeof params.halo === "string") batch.haloColor = params.halo;
    }
    out.push(batch);
  }
  return out;
}
