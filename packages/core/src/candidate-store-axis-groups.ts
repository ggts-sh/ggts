import { canonicalAxisToken } from "./candidate-axis-token.js";
import { closestOrthInRange } from "./candidate-geometry-nearest.js";
import type { CandidateStore } from "./candidate-store-types.js";
import type { Scene } from "./scene.js";
import type { CellValue } from "./table.js";

type SeriesBoundary = { start: number; end: number; layerIndex: number; seriesId: number };

/** The marks of one panel that share one axis value, in the order of their series. */
type AxisGroupMembers = Readonly<{
  permutation: Uint32Array;
  series: readonly Readonly<SeriesBoundary>[];
}>;

/** An axis value as a map key: a date and the number of its time are the same place. */
type AxisKey = number | string | boolean;
const axisKey = (value: CellValue): AxisKey =>
  value instanceof Date ? value.getTime() : (value as AxisKey);

/** For each axis value a list of its marks, by ascending id: `first.get(key)`, then `next[id]`. */
type MarksByValue = Readonly<{ first: ReadonlyMap<AxisKey, number>; next: Int32Array }>;

function linkMarksByValue(hasValue: Uint8Array, values: readonly CellValue[]): MarksByValue {
  const first = new Map<AxisKey, number>();
  const next = new Int32Array(hasValue.length);
  for (let id = hasValue.length - 1; id >= 0; id--) {
    if (hasValue[id] === 0) continue;
    const key = axisKey(values[id]!);
    next[id] = first.get(key) ?? -1;
    first.set(key, id);
  }
  return { first, next };
}

type LazyCandidateAxisGroupsInput = {
  readonly scene: Scene;
  readonly n: number;
  readonly flip: boolean;
  readonly batchIds: Uint32Array;
  readonly panelIds: Uint32Array;
  readonly ranks: Uint32Array;
  readonly series: Uint32Array;
  readonly sources: Uint32Array;
  readonly hasX: Uint8Array;
  readonly hasY: Uint8Array;
  readonly xs: Float32Array;
  readonly ys: Float32Array;
  readonly xValues: readonly CellValue[];
  readonly yValues: readonly CellValue[];
  readonly logicalValue: (id: number, axis: "x" | "y") => CellValue;
};

/**
 * Own axis-group indexing and member resolution. The first query of an axis links its marks
 * by value. The first query of a group collects and sorts the marks of only that group.
 */
export function createLazyCandidateAxisGroups(
  input: LazyCandidateAxisGroupsInput,
): CandidateStore["group"] {
  const {
    scene,
    n,
    flip,
    batchIds,
    panelIds,
    ranks,
    series,
    sources,
    hasX,
    hasY,
    xs,
    ys,
    xValues,
    yValues,
    logicalValue,
  } = input;
  const orthCoordinates = (axis: "x" | "y"): Float32Array =>
    axis === "x" ? (flip ? xs : ys) : flip ? ys : xs;
  const layerOf = (id: number): number => scene.batches[batchIds[id]!]!.layerIndex;
  const links: Partial<Record<"x" | "y", MarksByValue>> = {};
  /** Resolved groups of each panel, by axis value. */
  const groups: Record<"x" | "y", Map<AxisKey, AxisGroupMembers>[]> = { x: [], y: [] };
  const collectGroup = (axis: "x" | "y", panel: number, key: AxisKey): AxisGroupMembers => {
    const orth = orthCoordinates(axis);
    const { first, next } = (links[axis] ??=
      axis === "x" ? linkMarksByValue(hasX, xValues) : linkMarksByValue(hasY, yValues));
    const members: number[] = [];
    for (let id = first.get(key)!; id !== -1; id = next[id]!)
      if (panelIds[id] === panel) members.push(id);
    members.sort(
      (a, b) =>
        ranks[a]! - ranks[b]! ||
        layerOf(a) - layerOf(b) ||
        series[a]! - series[b]! ||
        orth[a]! - orth[b]! ||
        batchIds[a]! - batchIds[b]! ||
        sources[a]! - sources[b]!,
    );
    const boundaries: SeriesBoundary[] = [];
    for (let at = 0; at < members.length; at++) {
      const layerIndex = layerOf(members[at]!);
      const seriesId = series[members[at]!]!;
      const last = boundaries.at(-1);
      if (last?.layerIndex === layerIndex && last.seriesId === seriesId) last.end = at + 1;
      else boundaries.push({ start: at, end: at + 1, layerIndex, seriesId });
    }
    return { permutation: Uint32Array.from(members), series: boundaries };
  };
  return (seedId, axis) => {
    if (seedId < 0 || seedId >= n) return null;
    if ((axis === "x" ? hasX : hasY)[seedId] !== 1) return null;
    const axisValue = logicalValue(seedId, axis);
    const key = axisKey(axisValue);
    const panel = panelIds[seedId]!;
    const resolved = (groups[axis][panel] ??= new Map());
    let members = resolved.get(key);
    if (members === undefined) {
      members = collectGroup(axis, panel, key);
      resolved.set(key, members);
    }
    const { permutation, series: boundaries } = members;
    const orth = orthCoordinates(axis);
    const seedLayer = layerOf(seedId);
    const memberIds = new Uint32Array(boundaries.length);
    const seedOrth = orth[seedId]!;
    for (let boundaryIndex = 0; boundaryIndex < boundaries.length; boundaryIndex++) {
      const boundary = boundaries[boundaryIndex]!;
      if (boundary.layerIndex === seedLayer && boundary.seriesId === series[seedId]) {
        memberIds[boundaryIndex] = seedId;
        continue;
      }
      // Rank precedes orth in the bucket sort; mixed ranks require a linear
      // closest-member scan rather than a binary search of unsorted coordinates.
      const firstId = permutation[boundary.start]!;
      const lastId = permutation[boundary.end - 1]!;
      memberIds[boundaryIndex] = closestOrthInRange(
        permutation,
        orth,
        batchIds,
        sources,
        boundary.start,
        boundary.end,
        seedOrth,
        ranks[firstId] === ranks[lastId],
      );
    }
    return {
      axis,
      axisValue,
      token: canonicalAxisToken(axisValue)!,
      focusId: seedId,
      memberIds,
      range: { axis, panelIndex: panel, start: 0, end: permutation.length, permutation },
    };
  };
}
