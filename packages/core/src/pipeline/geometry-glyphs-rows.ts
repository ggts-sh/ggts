/**
 * Per-row text glyph emission into preallocated typed geometry buffers.
 *
 * Matches geometry-rects-emit / geometry-points-collect: pre-size to frame.n,
 * then compact only when marks were dropped (NaN coords / missing label).
 */
import { bandKey } from "../scales/train.js";

import type { LayerFrame, ResolvedColorScale } from "./types.js";
import type { Frame } from "./geometry-shared.js";
import { mappedPaintVector } from "./geometry-style.js";
import { positionOf } from "./geometry-shared.js";

export interface EmittedGlyphs {
  positions: Float32Array;
  rowIndex: Uint32Array;
  /** Frame-local rows for mapped style vectors (not source rowIndex). */
  styleRows: Uint32Array;
  /** Projected data anchors before dx/dy, allocated only for repel leaders. */
  repelAnchors: Float32Array | undefined;
  texts: string[];
  colors: string[] | null;
  kept: number;
  removed: number;
}

export function emitGlyphRows(input: {
  frame: LayerFrame;
  fx: Frame;
  color: ResolvedColorScale | null;
  wantsColors: boolean;
  dx: number;
  dy: number;
}): EmittedGlyphs {
  const { frame, fx, color, wantsColors, dx, dy } = input;
  const { binding, n } = frame;
  const positions = new Float32Array(n * 2);
  const rowIndex = new Uint32Array(n);
  const styleRows = new Uint32Array(n);
  const texts = Array.from<string>({ length: n });
  const layer = binding.layer;
  const repelAnchors =
    (layer.geom === "text" || layer.geom === "label") &&
    layer.position === "repel" &&
    layer.positionParams?.leader === true
      ? new Float32Array(n * 2)
      : undefined;
  let kept = 0;
  let removed = 0;
  for (let row = 0; row < n; row++) {
    const tx = positionOf(fx.xScale, frame.xNumeric, frame.xValues, row, frame.offsetX);
    const ty = positionOf(fx.yScale, frame.yNumeric, frame.yValues, row, frame.offsetY);
    const label =
      binding.labelConstant ?? (frame.labelValues === null ? null : frame.labelValues[row]);
    if (Number.isNaN(tx) || Number.isNaN(ty) || label === null) {
      removed++;
      continue;
    }
    if (repelAnchors !== undefined) {
      repelAnchors[kept * 2] = tx * fx.innerWidth;
      repelAnchors[kept * 2 + 1] = fx.innerHeight - ty * fx.innerHeight;
    }
    positions[kept * 2] = tx * fx.innerWidth + dx;
    positions[kept * 2 + 1] = fx.innerHeight - ty * fx.innerHeight + dy;
    rowIndex[kept] = frame.rowIndex[row]!;
    styleRows[kept] = row;
    texts[kept] = bandKey(label);
    kept++;
  }

  const styleSlice = styleRows.subarray(0, kept);
  const outColors =
    wantsColors && color !== null ? mappedPaintVector(frame, "color", color, styleSlice) : null;

  if (kept === n) {
    return {
      positions,
      rowIndex,
      styleRows,
      repelAnchors,
      texts,
      colors: outColors,
      kept,
      removed,
    };
  }
  if (kept === 0) {
    return {
      positions: new Float32Array(0),
      rowIndex: new Uint32Array(0),
      styleRows: new Uint32Array(0),
      repelAnchors: repelAnchors?.slice(0, 0),
      texts: [],
      colors: wantsColors ? [] : null,
      kept: 0,
      removed,
    };
  }
  // Sparse path: compact so full-n scratch can be GC'd.
  return {
    positions: positions.subarray(0, kept * 2).slice(),
    rowIndex: rowIndex.subarray(0, kept).slice(),
    styleRows: styleSlice.slice(),
    repelAnchors: repelAnchors?.subarray(0, kept * 2).slice(),
    texts: texts.slice(0, kept),
    colors: outColors,
    kept,
    removed,
  };
}
