/** Deterministic screen-space label relaxation after final coordinate projection. */
import type { PositionParams } from "@ggts-sh/spec";

import type { GlyphsBatch } from "../scene.js";

interface RepelItem {
  index: number;
  desired: number;
  center: number;
  half: number;
  anchorDelta: number;
}

function visibleSize(batch: GlyphsBatch, index: number, axis: "x" | "y", withBox: boolean): number {
  const padding = batch.boxPadding ?? 0;
  const measured = axis === "x" ? batch.boxWidths![index]! : batch.boxHeights![index]!;
  if (withBox) return measured + (batch.boxStrokeWidth ?? 0.5);
  return Math.max(0, measured - 2 * padding);
}

function itemFor(batch: GlyphsBatch, index: number, axis: "x" | "y", withBox: boolean): RepelItem {
  const size = visibleSize(batch, index, axis, withBox);
  const anchor = batch.positions[index * 2 + (axis === "x" ? 0 : 1)]!;
  if (axis === "y") {
    return { index, desired: anchor, center: anchor, half: size / 2, anchorDelta: 0 };
  }

  const padding = withBox ? (batch.boxPadding ?? 0) : 0;
  const left =
    batch.anchor === "start"
      ? anchor - padding
      : batch.anchor === "end"
        ? anchor + padding - size
        : anchor - size / 2;
  const center = left + size / 2;
  return { index, desired: center, center, half: size / 2, anchorDelta: anchor - center };
}

function relaxGroup(items: RepelItem[], min: number, max: number, gap: number): void {
  items.sort((a, b) => a.desired - b.desired || a.index - b.index);
  let cursor = min;
  for (const item of items) {
    item.center = Math.max(item.desired, cursor + item.half);
    cursor = item.center + item.half + gap;
  }

  cursor = max;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]!;
    item.center = Math.min(item.center, cursor - item.half);
    cursor = item.center - item.half - gap;
  }

  const first = items[0]!;
  const underflow = min - (first.center - first.half);
  if (underflow > 0) {
    // More label extent than panel extent cannot satisfy both constraints.
    // Preserve separation and shift the whole run instead of overlapping it.
    for (const item of items) item.center += underflow;
  }
}

function collectRepelGroups(
  batch: GlyphsBatch,
  axis: "x" | "y",
  withBox: boolean,
): Map<number, number[]> {
  const groups = new Map<number, number[]>();
  for (let i = 0; i < batch.texts.length; i++) {
    if ((!withBox && batch.texts[i] === "") || (batch.alphas?.[i] ?? batch.alpha) <= 0) continue;
    const orthogonal = batch.positions[i * 2 + (axis === "x" ? 1 : 0)]!;
    const along = batch.positions[i * 2 + (axis === "x" ? 0 : 1)]!;
    if (!Number.isFinite(orthogonal) || !Number.isFinite(along)) continue;
    const group = groups.get(orthogonal);
    if (group === undefined) groups.set(orthogonal, [i]);
    else group.push(i);
  }
  return groups;
}

/** Relax labels sharing the orthogonal coordinate, retaining source-order tie breaks. */
export function repelGlyphs(
  batch: GlyphsBatch,
  params: PositionParams,
  width: number,
  height: number,
  withBox: boolean,
): void {
  const axis = params.direction ?? "y";
  const gap = params.minGap ?? 2;
  batch.clip = false;
  if (params.leader === true) {
    batch.repelAnchors = batch.positions.slice();
    batch.leaderWidth = params.leaderWidth ?? 1;
    if (params.leaderColor !== undefined) batch.leaderColor = params.leaderColor;
  }

  for (const indices of collectRepelGroups(batch, axis, withBox).values()) {
    const items = indices.map((index) => itemFor(batch, index, axis, withBox));
    relaxGroup(items, 0, axis === "x" ? width : height, gap);
    for (const item of items) {
      batch.positions[item.index * 2 + (axis === "x" ? 0 : 1)] = item.center + item.anchorDelta;
    }
  }
}
