/**
 * Granular registration (#1420): geom spoke. Imported by the matching <Geom*>
 * shell or by spec-driven apps opting into this family without registerAll().
 * Composed by the register-all modules.
 *
 * @lifecycle experimental
 */
import type { SpokeParams } from "@ggts-sh/spec";

import type { GeometryBatch } from "../scene.js";
import type { ColumnTransformConfig } from "../scales/transform.js";
import { spokeEndpoints } from "../stats/spoke.js";
import { finiteSegmentBatch } from "./geometry-segment-finite.js";
import { registerGeomBatch } from "./geometry-registry.js";
import { positionColumn } from "./temporal-position.js";
import type { LayerFrame } from "./types.js";

function single(batch: GeometryBatch | null): GeometryBatch[] {
  return batch === null ? [] : [batch];
}

function applyPositionTransform(
  semantic: Float64Array,
  transform: ColumnTransformConfig | undefined,
): Float64Array {
  if (transform === undefined) return semantic;
  const out = new Float64Array(semantic.length);
  for (let i = 0; i < semantic.length; i++) {
    const value = semantic[i]!;
    out[i] = transform.transform.valid(value) ? transform.transform.forward(value) : Number.NaN;
  }
  return out;
}

function populateSpokeEndpoints(frame: LayerFrame): void {
  const { binding, table, n } = frame;
  if (binding.xField === null || binding.yField === null) return;
  const params = (binding.layer.params ?? {}) as SpokeParams;
  const angle = new Float64Array(n);
  const radius = new Float64Array(n);
  if (binding.angleField === null) angle.fill(params.angle ?? 0);
  else angle.set(table.numeric(binding.angleField));
  if (binding.radiusField === null) radius.fill(params.radius ?? 1);
  else radius.set(table.numeric(binding.radiusField));
  const xSem = positionColumn(table, binding.xField, binding.xConversion);
  const ySem = positionColumn(table, binding.yField, binding.yConversion);
  const tips = spokeEndpoints(xSem, ySem, angle, radius);
  frame.xend = applyPositionTransform(tips.xend, binding.xTransform);
  frame.yend = applyPositionTransform(tips.yend, binding.yTransform);
}

let registered = false;

/** Idempotent: safe to call more than once. */
export function registerSpoke(): void {
  if (registered) return;
  registered = true;
  registerGeomBatch(
    "spoke",
    (frame, fx, color, _fill, styles, warnings) =>
      single(finiteSegmentBatch(frame, fx, color, styles, warnings)),
    { identity: populateSpokeEndpoints },
  );
}
