import { encodeKey, type PositionTransformName } from "./index.js";
import type { SemanticIntervalAxis } from "./interaction-types.js";

export type BoundsScale = "linear" | "time" | "band";
export type BoundsCategoryValue = string | number | boolean | bigint | null | undefined | Date;

export function semanticAxisFromBounds(
  scale: BoundsScale,
  transform: PositionTransformName,
  bounds: readonly [number, number] | readonly [BoundsCategoryValue, BoundsCategoryValue],
): SemanticIntervalAxis {
  if (scale === "band") {
    return Object.freeze({
      kind: "band",
      values: Object.freeze(bounds.map((bound) => encodeKey(bound))),
    });
  }
  const first = bounds[0] as number;
  const second = bounds[1] as number;
  const domain: readonly [number, number] = Object.freeze(
    first <= second ? [first, second] : [second, first],
  );
  return Object.freeze({
    kind: scale,
    transform,
    domain,
  });
}
