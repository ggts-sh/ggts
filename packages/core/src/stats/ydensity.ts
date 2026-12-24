/**
 * The ydensity stat (ggplot2 stat_ydensity clean-room) — KDE over continuous y
 * per discrete x category (and group), producing mirrored violin widths.
 *
 * Stat output contract:
 *  - required inputs: continuous y; x (category); optional group
 *  - generated: density, scaled, count, violinwidth; y is the evaluation grid
 *  - x is the categorical position (repeated per grid point)
 *  - scale: "area" | "count" | "width" (default area) controls relative max width
 *  - trim: true → cut=0 (data range); false → cut=3 (density tails)
 *  - groups with <2 finite y dropped
 *
 * Reuses {@link statDensity} KDE per (x, group) bucket.
 */
import { createCellIds, internKey } from "./cell-ids.js";
import type { CellValue } from "../table.js";

import { statDensity } from "./density.js";

type ViolinScale = "area" | "count" | "width";

interface YDensityParamsInput {
  bw?: number;
  adjust?: number;
  n?: number;
  trim?: boolean;
  scale?: ViolinScale;
}

export interface YDensityStatInput {
  y: Float64Array;
  x: readonly CellValue[];
  groups: readonly number[];
  carried?: Readonly<Record<string, readonly CellValue[]>>;
  params?: YDensityParamsInput;
}

export interface YDensityStatResult {
  x: CellValue[];
  y: Float64Array;
  density: Float64Array;
  scaled: Float64Array;
  count: Float64Array;
  violinwidth: Float64Array;
  groups: number[];
  /** Sample size per output row's violin (for diagnostics). */
  n: Float64Array;
  carried: Record<string, CellValue[]>;
  dropped: number;
  droppedGroups: number;
}

interface Bucket {
  x: CellValue;
  group: number;
  rows: number[];
}

type PartialViolin = {
  x: CellValue;
  group: number;
  y: Float64Array;
  density: Float64Array;
  scaled: Float64Array;
  count: Float64Array;
  n: number;
  firstRow: number;
};

function collectBuckets(input: YDensityStatInput) {
  const buckets: Bucket[] = [];
  const cellId = createCellIds();
  const groupIds = new Map<number, number>();
  const slots = new Map<number, number>();
  let dropped = 0;
  for (let i = 0; i < input.y.length; i++) {
    if (!Number.isFinite(input.y[i]!)) {
      dropped++;
      continue;
    }
    const x = input.x[i] ?? null;
    const group = input.groups[i]!;
    const slot = internKey(slots, internKey(groupIds, group) * input.y.length + cellId(x));
    if (slot === buckets.length) buckets.push({ x, group, rows: [] });
    buckets[slot]!.rows.push(i);
  }
  return { buckets, dropped };
}

export function statYDensity(input: YDensityStatInput): YDensityStatResult {
  const { y } = input;
  const params = input.params ?? {};
  const scaleMode: ViolinScale = params.scale ?? "area";
  const trim = params.trim ?? true;
  const cut = trim ? 0 : 3;
  const gridN = params.n ?? 512;
  const carriedNames = Object.keys(input.carried ?? {});

  const { buckets, dropped } = collectBuckets(input);
  const violins: PartialViolin[] = [];
  let droppedGroups = 0;
  let maxN = 1;

  for (const b of buckets) {
    if (b.rows.length < 2) {
      droppedGroups++;
      continue;
    }
    const ny = b.rows.length;
    const values = new Float64Array(ny);
    for (let j = 0; j < ny; j++) values[j] = y[b.rows[j]!]!;
    const dens = statDensity({
      x: values,
      groups: Array.from({ length: ny }, () => 0),
      params: {
        ...(params.bw !== undefined && { bw: params.bw }),
        ...(params.adjust !== undefined && { adjust: params.adjust }),
        n: gridN,
        cut,
      },
    });
    if (dens.x.length === 0) {
      droppedGroups++;
      continue;
    }
    maxN = Math.max(maxN, ny);
    violins.push({
      x: b.x,
      group: b.group,
      y: dens.x,
      density: dens.density,
      scaled: dens.scaled,
      count: dens.count,
      n: ny,
      firstRow: b.rows[0]!,
    });
  }

  const outX: CellValue[] = [];
  const outY: number[] = [];
  const outDensity: number[] = [];
  const outScaled: number[] = [];
  const outCount: number[] = [];
  const outWidth: number[] = [];
  const outN: number[] = [];
  const outGroups: number[] = [];
  const carried: Record<string, CellValue[]> = {};
  for (const name of carriedNames) carried[name] = [];

  for (const v of violins) {
    // Relative max width factor (ggplot2-ish): width/area/count.
    let factor = 1;
    if (scaleMode === "count") factor = v.n / maxN;
    else if (scaleMode === "area") factor = Math.sqrt(v.n / maxN);
    // scale "width": factor stays 1 (equal max width)
    for (let k = 0; k < v.y.length; k++) {
      outX.push(v.x);
      outY.push(v.y[k]!);
      outDensity.push(v.density[k]!);
      outScaled.push(v.scaled[k]!);
      outCount.push(v.count[k]!);
      outWidth.push(v.scaled[k]! * factor);
      outN.push(v.n);
      outGroups.push(v.group);
      for (const name of carriedNames) {
        carried[name]!.push(input.carried![name]![v.firstRow]!);
      }
    }
  }

  return {
    x: outX,
    y: Float64Array.from(outY),
    density: Float64Array.from(outDensity),
    scaled: Float64Array.from(outScaled),
    count: Float64Array.from(outCount),
    violinwidth: Float64Array.from(outWidth),
    groups: outGroups,
    n: Float64Array.from(outN),
    carried,
    dropped,
    droppedGroups,
  };
}
