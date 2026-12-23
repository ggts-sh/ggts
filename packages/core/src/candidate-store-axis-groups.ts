import type { CanonicalAxisToken } from "./candidate-axis-token.js";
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

/** For each axis value a list of its marks, by ascending id: `first[token]`, then `next[id]`. */
type MarksByToken = Readonly<{ first: Int32Array; next: Int32Array }>;

function linkMarksByToken(tokenIds: Int32Array, tokenCount: number): MarksByToken {
  const first = new Int32Array(tokenCount).fill(-1);
  const next = new Int32Array(tokenIds.length);
  for (let id = tokenIds.length - 1; id >= 0; id--) {
    const token = tokenIds[id]!;
    if (token === -1) continue;
    next[id] = first[token]!;
    first[token] = id;
  }
  return { first, next };
}

type LazyCandidateAxisGroupsInput = {
  readonly scene: Scene;
  readonly n: number;
  readonly flip: boolean;
  readonly tokens: CanonicalAxisToken[];
  readonly batchIds: Uint32Array;
  readonly panelIds: Uint32Array;
  readonly ranks: Uint32Array;
  readonly series: Uint32Array;
  readonly sources: Uint32Array;
  readonly xTokenIds: Int32Array;
  readonly yTokenIds: Int32Array;
  readonly xs: Float32Array;
  readonly ys: Float32Array;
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
    tokens,
    batchIds,
    panelIds,
    ranks,
    series,
    sources,
    xTokenIds,
    yTokenIds,
    xs,
    ys,
    logicalValue,
  } = input;
  const tokenCount = Math.max(tokens.length, 1);
  const bucketKey = (panel: number, tokenId: number): number => panel * tokenCount + tokenId;
  const orthCoordinates = (axis: "x" | "y"): Float32Array =>
    axis === "x" ? (flip ? xs : ys) : flip ? ys : xs;
  const layerOf = (id: number): number => scene.batches[batchIds[id]!]!.layerIndex;
  const links: Partial<Record<"x" | "y", MarksByToken>> = {};
  const groups = { x: new Map<number, AxisGroupMembers>(), y: new Map<number, AxisGroupMembers>() };
  const collectGroup = (axis: "x" | "y", panel: number, key: number): AxisGroupMembers => {
    const orth = orthCoordinates(axis);
    const { first, next } = (links[axis] ??= linkMarksByToken(
      axis === "x" ? xTokenIds : yTokenIds,
      tokenCount,
    ));
    const members: number[] = [];
    for (let id = first[key]!; id !== -1; id = next[id]!)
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
    const keys = axis === "x" ? xTokenIds : yTokenIds;
    const key = keys[seedId];
    if (key === -1 || key === undefined) return null;
    const panel = panelIds[seedId]!;
    const groupKey = bucketKey(panel, key);
    let members = groups[axis].get(groupKey);
    if (members === undefined) {
      members = collectGroup(axis, panel, key);
      groups[axis].set(groupKey, members);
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
      axisValue: logicalValue(seedId, axis),
      token: tokens[key]!,
      focusId: seedId,
      memberIds,
      range: { axis, panelIndex: panel, start: 0, end: permutation.length, permutation },
    };
  };
}
