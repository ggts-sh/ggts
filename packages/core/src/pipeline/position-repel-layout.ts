import { bandKey, type PositionScale } from "../scales/train.js";
import type { CellValue } from "../table.js";
import { FONT_METRICS } from "../layout/font-metrics.js";
import { MetricsTableMeasurer } from "../layout/measure.js";

import { DEFAULT_TEXT_SIZE, positionOf } from "./geometry-shared.js";
import { numericStyleVector, type ResolvedStyleScales } from "./geometry-style.js";
import type { LayerFrame } from "./types.js";

const measurer = new MetricsTableMeasurer(FONT_METRICS);
const RIGHTMOST_EPSILON = 1e-6;

interface RightReserveContext {
  scale: PositionScale;
  numeric: Float64Array | null;
  values: LayerFrame["xValues"];
  offset: Float64Array | null;
  sizes: Float32Array | undefined;
  fontSize: number;
  dx: number;
  boxExtra: number;
  rightmost: number;
}

function visibleLabel(frame: LayerFrame, row: number): CellValue | null {
  const { binding } = frame;
  const label =
    binding.labelConstant ?? (frame.labelValues === null ? null : frame.labelValues[row]);
  return label === null || label === undefined || (binding.layer.geom === "text" && label === "")
    ? null
    : label;
}

function rowRightReserve(frame: LayerFrame, row: number, context: RightReserveContext): number {
  const label = visibleLabel(frame, row);
  if (label === null) return 0;
  const projected = positionOf(context.scale, context.numeric, context.values, row, context.offset);
  if (!Number.isFinite(projected) || Math.abs(projected - context.rightmost) > RIGHTMOST_EPSILON) {
    return 0;
  }
  const size = context.sizes?.[row] ?? context.fontSize;
  return context.dx + measurer.measureWidth(bandKey(label), size) + context.boxExtra;
}

function glyphLayoutMetrics(
  frame: LayerFrame,
  styles: ResolvedStyleScales,
  paramSize: number | undefined,
): Pick<RightReserveContext, "fontSize" | "sizes"> {
  const { binding, n } = frame;
  const fontSize =
    typeof binding.size?.constant === "number"
      ? binding.size.constant
      : (paramSize ?? DEFAULT_TEXT_SIZE);
  const sizes =
    binding.size === undefined
      ? undefined
      : numericStyleVector(
          frame,
          "size",
          Uint32Array.from({ length: n }, (_, row) => row),
          styles,
        );
  return { fontSize, sizes };
}

function rightmostProjection(
  frame: LayerFrame,
  scale: PositionScale,
  numeric: Float64Array | null,
  values: LayerFrame["xValues"],
  offset: Float64Array | null,
): number {
  let rightmost = Number.NEGATIVE_INFINITY;
  for (let row = 0; row < frame.n; row++) {
    if (visibleLabel(frame, row) === null) continue;
    const projected = positionOf(scale, numeric, values, row, offset);
    if (Number.isFinite(projected)) rightmost = Math.max(rightmost, projected);
  }
  return rightmost;
}

function frameRightReserve(
  frame: LayerFrame,
  panelScale: { x: PositionScale; y: PositionScale },
  flip: boolean,
  styles: ResolvedStyleScales,
): number {
  const { binding, n } = frame;
  const layer = binding.layer;
  if (layer.geom !== "text" && layer.geom !== "label") return 0;
  if (layer.position !== "repel" || layer.positionParams?.direction === "x") return 0;
  const params = layer.params ?? {};
  const dx = params.dx ?? 0;
  if (params.anchor !== "start" || dx <= 0) return 0;

  const scale = flip ? panelScale.y : panelScale.x;
  const numeric = flip ? frame.yNumeric : frame.xNumeric;
  const values = flip ? frame.yValues : frame.xValues;
  const offset = flip ? frame.offsetY : frame.offsetX;
  const context: RightReserveContext = {
    scale,
    numeric,
    values,
    offset,
    rightmost: rightmostProjection(frame, scale, numeric, values, offset),
    dx,
    boxExtra:
      layer.geom === "label"
        ? 2 * (layer.params?.padding ?? 3) + (layer.params?.linewidth ?? 0.5)
        : 0,
    ...glyphLayoutMetrics(frame, styles, params.size),
  };

  let reserve = 0;
  for (let row = 0; row < n; row++) {
    reserve = Math.max(reserve, rowRightReserve(frame, row, context));
  }
  return reserve;
}

/** Measured overflow reserved beside each panel for right-edge repelled labels. */
export function measureRepelRightMargins(
  panelFrames: readonly (readonly LayerFrame[])[],
  panelScales: readonly { x: PositionScale; y: PositionScale }[],
  flip: boolean,
  styles: ResolvedStyleScales,
): number[] {
  return panelFrames.map((frames, panelIndex) =>
    Math.ceil(
      frames.reduce(
        (reserve, frame) =>
          Math.max(reserve, frameRightReserve(frame, panelScales[panelIndex]!, flip, styles)),
        0,
      ),
    ),
  );
}
