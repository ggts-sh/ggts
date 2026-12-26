/**
 * Pure legend-focus identity helpers and opaque structured-identity key index.
 *
 * Owns structured entry identity comparison, the nested-Map `LegendEntryKeyIndex`
 * (no `"${scale}:${entryIndex}"` string keys, no runtime `Object.freeze`),
 * interactive entry listing, key-set equality, source mapping, pressed-identity
 * matching, and roving-index math.
 */
import type { InteractionSource, LegendFocusChange } from "./interaction-types.js";
import { isInteractiveStepsLegendEntry } from "./scene-legend-steps.js";
import type {
  SceneDiscreteLegend,
  SceneInteractiveStepsLegendEntry,
  SceneLegend,
  SceneLegendEntry,
  SceneStepsLegend,
} from "./scene.js";

/** Stable renderer identity for one entry in one interactive legend. */
export interface LegendEntryIdentity {
  readonly scale: LegendFocusChange["scale"];
  readonly entryIndex: number;
}

/** Opaque index mapping structured legend entry identity to semantic keys. */
export interface LegendEntryKeyIndex {
  readonly size: number;
  keysFor(identity: LegendEntryIdentity): readonly PropertyKey[];
}

const NO_KEYS: readonly PropertyKey[] = [];

export const EMPTY_LEGEND_ENTRY_KEY_INDEX: LegendEntryKeyIndex = {
  size: 0,
  keysFor: () => NO_KEYS,
};

/** Build an opaque structured-identity key index backed by nested Maps. */
export function createLegendEntryKeyIndex(
  entries: Iterable<readonly [LegendEntryIdentity, readonly PropertyKey[]]>,
): LegendEntryKeyIndex {
  const byScale = new Map<LegendEntryIdentity["scale"], Map<number, readonly PropertyKey[]>>();
  let size = 0;
  for (const [identity, keys] of entries) {
    let byIndex = byScale.get(identity.scale);
    if (byIndex === undefined) {
      byIndex = new Map();
      byScale.set(identity.scale, byIndex);
    }
    if (!byIndex.has(identity.entryIndex)) size++;
    byIndex.set(identity.entryIndex, keys);
  }
  if (size === 0) return EMPTY_LEGEND_ENTRY_KEY_INDEX;
  return {
    size,
    keysFor(identity) {
      return byScale.get(identity.scale)?.get(identity.entryIndex) ?? NO_KEYS;
    },
  };
}

/** Structural equality for two legend entry identities. */
export function sameLegendEntryIdentity(
  left: LegendEntryIdentity | null | undefined,
  right: LegendEntryIdentity | null | undefined,
): boolean {
  if (left === right) return true;
  if (left === null || left === undefined || right === null || right === undefined) return false;
  return left.scale === right.scale && left.entryIndex === right.entryIndex;
}

/** Narrow a public scene legend scale string to the interactive aesthetic union. */
export function isInteractiveLegendScale(scale: string): scale is LegendEntryIdentity["scale"] {
  return (
    scale === "color" ||
    scale === "fill" ||
    scale === "size" ||
    scale === "linewidth" ||
    scale === "alpha" ||
    scale === "shape" ||
    scale === "linetype"
  );
}

export type LegendInteractionSource = "pointer" | "touch" | "focus" | "keyboard";

export interface LegendEntryAction {
  readonly identity: LegendEntryIdentity;
  readonly entry: SceneLegendEntry;
  readonly source: LegendInteractionSource;
}

/** One interactive legend entry flattened for hit targets / roving focus. */
export type InteractiveLegendEntry =
  | {
      readonly legend: SceneDiscreteLegend;
      readonly entry: SceneLegendEntry;
      readonly identity: LegendEntryIdentity;
    }
  | {
      readonly legend: SceneStepsLegend & { readonly scale: LegendEntryIdentity["scale"] };
      readonly entry: SceneInteractiveStepsLegendEntry;
      readonly identity: LegendEntryIdentity;
    };

/**
 * Flatten discrete and fully described stepped scene legends into targets.
 * Ramp legends and legacy steps without bin bounds are excluded.
 */
export function buildInteractiveLegendEntries(
  legends: readonly SceneLegend[],
): InteractiveLegendEntry[] {
  return legends.flatMap<InteractiveLegendEntry>((sceneLegend) => {
    if (sceneLegend.type === "discrete")
      return sceneLegend.interactive === false
        ? []
        : sceneLegend.entries.map((entry, entryIndex) => ({
            legend: sceneLegend,
            entry,
            identity: { scale: sceneLegend.scale, entryIndex },
          }));
    if (sceneLegend.type !== "steps" || !isInteractiveLegendScale(sceneLegend.scale)) return [];
    const stepsLegend = sceneLegend as SceneStepsLegend & {
      readonly scale: LegendEntryIdentity["scale"];
    };
    return sceneLegend.entries.flatMap((entry, entryIndex) =>
      isInteractiveStepsLegendEntry(entry)
        ? [{ legend: stepsLegend, entry, identity: { scale: stepsLegend.scale, entryIndex } }]
        : [],
    );
  });
}

/**
 * Set equality for PropertyKey collections (order-insensitive, duplicate-tolerant).
 * Distinct Symbols never equal even when descriptions match.
 */
export function samePropertyKeySet(
  left: readonly PropertyKey[],
  right: readonly PropertyKey[],
): boolean {
  if (left === right) return true;
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  if (leftSet.size !== rightSet.size) return false;
  for (const key of leftSet) if (!rightSet.has(key)) return false;
  return true;
}

/** Map a legend interaction source to the public InteractionSource surface. */
export function legendInteractionSource(source: LegendInteractionSource): InteractionSource {
  if (source === "pointer" || source === "touch") return source;
  return "keyboard";
}

export type FindLegendPressedIdentityInput = {
  readonly keys: readonly PropertyKey[];
  readonly entries: readonly InteractiveLegendEntry[];
  readonly keyIndex: LegendEntryKeyIndex;
  readonly committed: {
    readonly identity: LegendEntryIdentity;
    readonly keys: readonly PropertyKey[];
  } | null;
};

/**
 * Whether a first-seen-unique key array matches a Set's membership.
 * Keeps entry comparisons O(K) without allocating a Set per legend entry.
 */
function uniqueKeysMatchSet(
  keys: readonly PropertyKey[],
  keySet: ReadonlySet<PropertyKey>,
): boolean {
  if (keys.length !== keySet.size) return false;
  for (const key of keys) if (!keySet.has(key)) return false;
  return true;
}

/**
 * Resolve which legend entry should appear pressed.
 * Committed identity wins when its key set still matches (even if multiple
 * entries share the same keys). Otherwise require exactly one matching entry.
 */
export function findLegendPressedIdentity(
  input: FindLegendPressedIdentityInput,
): LegendEntryIdentity | null {
  if (input.keys.length === 0) return null;
  if (input.entries.length === 0 && input.committed === null) return null;
  const inputSet = new Set(input.keys);
  if (input.committed !== null && uniqueKeysMatchSet(input.committed.keys, inputSet))
    return input.committed.identity;
  let match: LegendEntryIdentity | null = null;
  for (const entry of input.entries) {
    const entryKeys = input.keyIndex.keysFor(entry.identity);
    if (!uniqueKeysMatchSet(entryKeys, inputSet)) continue;
    if (match !== null) return null;
    match = entry.identity;
  }
  return match;
}

/**
 * Clamp a roving tabindex index into [0, count).
 * Empty lists return 0 so hosts can store a stable default.
 */
export function clampLegendRovingIndex(current: number, count: number): number {
  if (count <= 0) return 0;
  if (!Number.isFinite(current)) return 0;
  return Math.min(Math.max(0, Math.trunc(current)), count - 1);
}

/**
 * Non-wrapping roving navigation for Arrow/Home/End.
 * Unknown keys return the clamped current index. Empty lists return 0.
 */
export function moveLegendRovingIndex(current: number, key: string, count: number): number {
  if (count <= 0) return 0;
  const last = count - 1;
  const index = clampLegendRovingIndex(current, count);
  if (key === "ArrowRight" || key === "ArrowDown") return Math.min(last, index + 1);
  if (key === "ArrowLeft" || key === "ArrowUp") return Math.max(0, index - 1);
  if (key === "Home") return 0;
  if (key === "End") return last;
  return index;
}
