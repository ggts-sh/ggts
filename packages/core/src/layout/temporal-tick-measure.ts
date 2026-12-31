/** Measured temporal-label overlap and margin evaluation. */
import { MIN_TEMPORAL_LABEL_GAP_PX } from "@ggts-sh/spec/internal";

import { neighbourOverlap } from "./axis-overlap.js";
import type { AxisGuideTick } from "./guide-plan-types.js";
import type { TextMeasurer } from "./measure.js";

export interface TemporalTickMeasurementInput {
  domain: readonly [number, number];
  orient: "horizontal" | "vertical";
  extentPx: number;
  reverse: boolean;
  measurer: TextMeasurer;
  fontSize: number;
  marginCapPx: number;
  orthogonalMarginCapPx?: number;
  orthogonalChromePx?: number;
}

export interface MeasuredTemporalTick {
  value: AxisGuideTick["value"];
  label: string;
  labelAnchor?: "start" | "end";
}

export function evaluateTemporalTicks(
  ticks: readonly MeasuredTemporalTick[],
  input: TemporalTickMeasurementInput,
): { overlap: boolean; marginOverflow: boolean } {
  if (ticks.length === 0) return { overlap: false, marginOverflow: false };
  const [min, max] = input.domain;
  const span = max - min;
  const horizontal = input.orient === "horizontal";
  const projected = ticks
    .map((tick) => {
      const value = tick.value as number;
      const fraction = span === 0 ? 0.5 : (value - min) / span;
      const pos = (input.reverse ? 1 - fraction : fraction) * input.extentPx;
      const width = input.measurer.measureWidth(tick.label, input.fontSize);
      const height = input.measurer.measureHeight(input.fontSize);
      const anchored = horizontal && tick.labelAnchor !== undefined;
      const center = anchored
        ? tick.labelAnchor === "start"
          ? pos + width / 2
          : pos - width / 2
        : pos;
      return { pos: center, width, height, anchored };
    })
    .toSorted((left, right) => left.pos - right.pos);

  // projected is already sorted by pos above — skip re-sort in neighbourOverlap.
  const overlap = neighbourOverlap(
    projected.map((tick) => ({
      pos: tick.pos,
      half: horizontal ? tick.width / 2 : tick.height / 2,
    })),
    MIN_TEMPORAL_LABEL_GAP_PX,
    { alreadySorted: true },
  );
  // Match the resolved tickLength + tickLabelGap so compact themes do not warn
  // against the standard theme's larger chrome reserve.
  const tickChromePx = input.orthogonalChromePx ?? 6 + 3;
  const orthogonalCap = input.orthogonalMarginCapPx ?? input.marginCapPx;
  const marginOverflow = projected.some((tick) =>
    horizontal
      ? (!tick.anchored && tick.width / 2 > input.marginCapPx) ||
        tick.height + tickChromePx > orthogonalCap
      : tick.width + tickChromePx > input.marginCapPx || tick.height / 2 > orthogonalCap,
  );
  return { overlap, marginOverflow };
}
