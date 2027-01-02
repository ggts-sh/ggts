/**
 * Shared dodge slot keys and domain-ordered slot assignment without mutating finalized frames.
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
type DodgePayload = NonNullable<LayerFrame["dodge"]>;

export interface TrainedDodgeScales {
  fill: ResolvedColorScale | null;
  color: ResolvedColorScale | null;
  scalesConfig: NonNullable<PortableSpec["scales"]>;
}

/** Per-row slot keys: band categories, bin ids for binned axes, or numeric positions.
 * `encodeKey` matches the band scale's typed identity, so categories with
 * colliding labels (`1` vs `"1"`) occupy distinct slots. */
export function positionSlotKeys(frame: LayerFrame): (number | string)[] | null {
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

function explicitGroupField(frame: LayerFrame): string | null {
  const group = frame.binding.layer.aes?.["group"];
  if (group === undefined || group === null || !("field" in group)) return null;
  return group.field;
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

function explicitGroupValues(frame: LayerFrame, field: string): CellValue[] | null {
  if (!frame.table.has(field)) return null;
  const column = frame.table.column(field);
  const valueByGroup = new Map<number, CellValue>();
  for (let i = 0; i < frame.inputGroups.length; i++) {
    const id = frame.inputGroups[i]!;
    if (!valueByGroup.has(id)) valueByGroup.set(id, column[i]!);
  }
  return frame.groups.map((id) => valueByGroup.get(id) ?? null);
}

interface RankedEntry {
  frame: LayerFrame;
  values: readonly CellValue[];
}

/**
 * Assign comparable integer ranks across a set of frames sharing one scale or
 * value namespace. Calling `scale.indexOf` before the null fallback keeps
 * explicit null domain entries in place, and deriving `unknownBase` from the
 * largest observed index keeps grow-mode raw indices ahead of null/unknowns.
 */
function rankFrames(
  entries: readonly RankedEntry[],
  scale?: ColorScale | ManualColorScale,
  seedValues?: readonly CellValue[],
): Map<LayerFrame, number[]> {
  const cellId = createCellIds();
  if (seedValues !== undefined) {
    for (const value of seedValues) {
      if (value !== null && value !== undefined) cellId(value);
    }
  }
  let maxIndex = -1;
  let maxUnknown = -1;
  const tagsByFrame: Int32Array[] = [];
  for (const { values } of entries) {
    const tags = new Int32Array(values.length);
    for (let i = 0; i < values.length; i++) {
      const value = values[i]!;
      const index = scale === undefined || value === undefined ? undefined : scale.indexOf(value);
      if (index !== undefined) {
        tags[i] = index;
        if (index > maxIndex) maxIndex = index;
      } else if (value === null || value === undefined) {
        tags[i] = -1;
      } else {
        const id = cellId(value);
        tags[i] = -(id + 2);
        if (id > maxUnknown) maxUnknown = id;
      }
    }
    tagsByFrame.push(tags);
  }
  const unknownBase = maxIndex + 1;
  const nullRank = unknownBase + maxUnknown + 1;
  const orders = new Map<LayerFrame, number[]>();
  for (let f = 0; f < entries.length; f++) {
    const tags = tagsByFrame[f]!;
    orders.set(
      entries[f]!.frame,
      Array.from(tags, (tag) => {
        if (tag >= 0) return tag;
        return tag === -1 ? nullRank : unknownBase + (-tag - 2);
      }),
    );
  }
  return orders;
}

type OrderBucket = {
  key: string;
  scale?: ColorScale | ManualColorScale;
  seed?: readonly CellValue[];
} | null;

function channelBucket(
  channel: "fill" | "color",
  trained: TrainedDodgeScales,
  values: readonly CellValue[] | null,
  mode: "explicit" | "discrete" | "identity",
): OrderBucket {
  if (values === null) return null;
  const scale = channel === "fill" ? trained.fill : trained.color;
  if (mode === "identity") {
    return scale?.kind === "identity" ? { key: `${channel}:identity` } : null;
  }
  if (mode === "explicit" && trained.scalesConfig[channel]?.domain === undefined) return null;
  return isDiscreteColorScale(scale) ? { key: `${channel}:discrete`, scale: scale.scale } : null;
}

function groupBucket(frame: LayerFrame): OrderBucket {
  const groupField = explicitGroupField(frame);
  if (groupField === null) return null;
  const source = frame.binding.sourceTable;
  return {
    key: `group:${String(frame.binding.index)}`,
    ...(source.has(groupField) && { seed: source.column(groupField) }),
  };
}

function orderBucketForFrame(frame: LayerFrame, trained: TrainedDodgeScales): OrderBucket {
  return (
    channelBucket("fill", trained, frame.fillValues, "explicit") ??
    channelBucket("color", trained, frame.colorValues, "explicit") ??
    channelBucket("fill", trained, frame.fillValues, "discrete") ??
    channelBucket("color", trained, frame.colorValues, "discrete") ??
    channelBucket("fill", trained, frame.fillValues, "identity") ??
    channelBucket("color", trained, frame.colorValues, "identity") ??
    groupBucket(frame)
  );
}

function valuesForBucket(frame: LayerFrame, key: string): readonly CellValue[] | null {
  if (key.startsWith("fill:")) return frame.fillValues;
  if (key.startsWith("color:")) return frame.colorValues;
  const groupField = explicitGroupField(frame);
  return groupField === null ? null : explicitGroupValues(frame, groupField);
}

/** Compute and assign `frame.dodge` on a pre-finalized frame using global series order. */
export function applyFrameDodge(frame: LayerFrame, slots: readonly (number | string)[]): void {
  let order: number[] | undefined;
  if (!hasExplicitGroup(frame)) {
    const values = isDiscreteChannel(frame, "fill")
      ? frame.fillValues
      : isDiscreteChannel(frame, "color")
        ? frame.colorValues
        : null;
    if (values !== null) order = rankFrames([{ frame, values }]).get(frame);
  }
  const dodge = positionDodge({ slots, groups: frame.groups, order });
  frame.dodge = { slot: dodge.slot, slotCounts: dodge.slotCount };
}

/**
 * Compute domain-ordered dodge payloads across all panel frames without
 * mutating finalized `LayerFrame` objects. Returns null when no frame dodges.
 */
export function resolveFrameDodgeOverrides(
  panelFrames: readonly (readonly LayerFrame[])[],
  trained: TrainedDodgeScales,
): Map<LayerFrame, DodgePayload> | null {
  const seen = new Set<LayerFrame>();
  const buckets = new Map<
    string,
    {
      scale?: ColorScale | ManualColorScale;
      seed?: readonly CellValue[];
      entries: RankedEntry[];
    }
  >();
  for (const frames of panelFrames) {
    for (const frame of frames) {
      if (frame.dodge === null || seen.has(frame)) continue;
      seen.add(frame);
      const spec = orderBucketForFrame(frame, trained);
      if (spec === null) continue;
      const values = valuesForBucket(frame, spec.key);
      if (values === null) continue;
      let bucket = buckets.get(spec.key);
      if (bucket === undefined) {
        bucket = {
          ...(spec.scale !== undefined && { scale: spec.scale }),
          ...(spec.seed !== undefined && { seed: spec.seed }),
          entries: [],
        };
        buckets.set(spec.key, bucket);
      }
      bucket.entries.push({ frame, values });
    }
  }
  if (buckets.size === 0) return null;
  const overrides = new Map<LayerFrame, DodgePayload>();
  for (const bucket of buckets.values()) {
    const orders = rankFrames(bucket.entries, bucket.scale, bucket.seed);
    for (const { frame } of bucket.entries) {
      const slots = positionSlotKeys(frame);
      if (slots === null) continue;
      const dodge = positionDodge({ slots, groups: frame.groups, order: orders.get(frame) });
      overrides.set(frame, { slot: dodge.slot, slotCounts: dodge.slotCount });
    }
  }
  return overrides.size === 0 ? null : overrides;
}
