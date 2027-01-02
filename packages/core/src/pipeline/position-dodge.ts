/**
 * Shared dodge slot keys and consistent global/domain ordering across x slots.
 */
import type { PortableSpec } from "@ggts-sh/spec";

import { positionDodge } from "../positions/positions.js";
import type { ManualColorScale } from "../scales/non-position-color.js";
import { encodeKey } from "../scales/state.js";
import type { ColorScale } from "../scales/train.js";
import { createCellIds } from "../stats/cell-ids.js";
import type { CellValue } from "../table.js";

import type { LayerFrame, ResolvedColorScale } from "./types.js";

type DiscreteColorScale = Extract<ResolvedColorScale, { kind: "ordinal" | "manual" }>;

export interface TrainedDodgeScales {
  fill: ResolvedColorScale | null;
  color: ResolvedColorScale | null;
  scalesConfig: NonNullable<PortableSpec["scales"]>;
}

/** Per-row slot keys: band categories, or bin ids for binned bars.
 * `encodeKey` matches the band scale's typed identity, so categories with
 * colliding labels (`1` vs `"1"`) occupy distinct slots. */
export function barSlotKeys(frame: LayerFrame): (number | string)[] | null {
  // A binned position scale groups by the stable integer bin id, NOT the
  // rendered float center: raw source values inside one bin stack/dodge
  // together with no float-equality fragility and no id leak into geometry.
  const bin = frame.bin;
  const xBinId = bin === undefined || bin === null ? null : bin.xId;
  if (frame.binding?.xBinning !== undefined && xBinId !== null) {
    return Array.from(xBinId);
  }
  if (frame.xValues !== null) return frame.xValues.map((v) => encodeKey(v));
  if (frame.xNumeric !== null) return Array.from(frame.xNumeric);
  return null;
}

function isDiscreteColorScale(scale: ResolvedColorScale | null): scale is DiscreteColorScale {
  return scale !== null && (scale.kind === "ordinal" || scale.kind === "manual");
}

function hasExplicitGroup(frame: LayerFrame): boolean {
  const group = frame.binding.layer.aes?.["group"];
  return group !== undefined && group !== null && !("stat" in group);
}

function isDiscreteChannel(frame: LayerFrame, channel: "fill" | "color"): boolean {
  const binding = frame.binding[channel];
  const values = channel === "fill" ? frame.fillValues : frame.colorValues;
  if (values === null) return false;
  if (binding.forcedDiscrete === true) return true;
  return (
    binding.field !== null &&
    frame.table.has(binding.field) &&
    frame.table.discreteness(binding.field) === "discrete"
  );
}

function firstSeenOrder(values: readonly CellValue[]): number[] {
  const cellId = createCellIds();
  const nullRank = values.length;
  return Array.from(values, (value) =>
    value === null || value === undefined ? nullRank : cellId(value),
  );
}

function scaleOrder(values: readonly CellValue[], scale: ColorScale | ManualColorScale): number[] {
  const base = scale.domain.length;
  const nullRank = base + values.length;
  const unknownId = createCellIds();
  return Array.from(values, (value) => {
    if (value === null || value === undefined) return nullRank;
    const index = scale.indexOf(value);
    return index ?? base + unknownId(value);
  });
}

function discreteScaleOrder(
  scale: ResolvedColorScale | null,
  values: readonly CellValue[] | null,
): number[] | undefined {
  if (!isDiscreteColorScale(scale) || values === null) return undefined;
  return scaleOrder(values, scale.scale);
}

function identityOrder(
  scale: ResolvedColorScale | null,
  values: readonly CellValue[] | null,
): number[] | undefined {
  return scale?.kind === "identity" && values !== null ? firstSeenOrder(values) : undefined;
}

function trainedDodgeOrder(frame: LayerFrame, trained: TrainedDodgeScales): number[] | undefined {
  const fillExplicit = trained.scalesConfig.fill?.domain !== undefined;
  const colorExplicit = trained.scalesConfig.color?.domain !== undefined;
  if (fillExplicit) {
    const order = discreteScaleOrder(trained.fill, frame.fillValues);
    if (order !== undefined) return order;
  }
  if (colorExplicit) {
    const order = discreteScaleOrder(trained.color, frame.colorValues);
    if (order !== undefined) return order;
  }
  if (hasExplicitGroup(frame)) return undefined;
  return (
    discreteScaleOrder(trained.fill, frame.fillValues) ??
    discreteScaleOrder(trained.color, frame.colorValues) ??
    identityOrder(trained.fill, frame.fillValues) ??
    identityOrder(trained.color, frame.colorValues)
  );
}

function dodgeOrderOf(frame: LayerFrame, trained?: TrainedDodgeScales): number[] | undefined {
  if (trained !== undefined) return trainedDodgeOrder(frame, trained);
  if (hasExplicitGroup(frame)) return undefined;
  if (isDiscreteChannel(frame, "fill")) return firstSeenOrder(frame.fillValues!);
  if (isDiscreteChannel(frame, "color")) return firstSeenOrder(frame.colorValues!);
  return undefined;
}

/** Compute and assign `frame.dodge` using global series or trained scale domain order. */
export function applyFrameDodge(
  frame: LayerFrame,
  slots: readonly (number | string)[],
  trained?: TrainedDodgeScales,
): void {
  const order = dodgeOrderOf(frame, trained);
  const dodge = positionDodge({ slots, groups: frame.groups, order });
  frame.dodge = { slot: dodge.slot, slotCounts: dodge.slotCount };
}

/** Recompute `frame.dodge` once discrete color/fill scales are trained. */
export function refineFrameDodgeOrders(
  frames: readonly LayerFrame[],
  trained: TrainedDodgeScales,
): void {
  const seen = new Set<LayerFrame>();
  for (const frame of frames) {
    if (frame.dodge === null || seen.has(frame)) continue;
    seen.add(frame);
    const slots = barSlotKeys(frame);
    if (slots === null) continue;
    applyFrameDodge(frame, slots, trained);
  }
}
