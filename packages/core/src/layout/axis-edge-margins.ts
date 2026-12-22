/** Exterior half-label overhang for the first/last labeled x ticks. */
import type { Tick } from "./layout-types.js";
import type { TextMeasurer } from "./measure.js";

export function xEdgeLabelOverhangs(
  ticks: readonly Tick[],
  measurer: TextMeasurer,
  fontSize: number,
): { first: number; last: number } {
  const labeled = ticks.filter((tick) => tick.labeled);
  if (labeled.length === 0) return { first: 0, last: 0 };
  const anchoredStart = labeled.some((tick) => tick.labelAnchor === "start");
  const anchoredEnd = labeled.some((tick) => tick.labelAnchor === "end");
  return {
    first: anchoredStart ? 0 : measurer.measureWidth(labeled[0]!.label, fontSize) / 2,
    last: anchoredEnd ? 0 : measurer.measureWidth(labeled.at(-1)!.label, fontSize) / 2,
  };
}
