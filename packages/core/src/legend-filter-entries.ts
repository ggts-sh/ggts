/**
 * Pure legend-filter value/bin tokens, visibility predicates, and field/constant eligibility.
 *
 * Uses `readonly` TypeScript contracts without runtime `Object.freeze`.
 */
import type { LegendFilterBin, LegendFilterOptions } from "./interaction-types.js";
import {
  binnedScaleForSlot,
  isValueInStepEntry,
  type LegendMappedField,
  type LegendScaleSlots,
} from "./legend-step-lookup.js";
import { encodeKey } from "./scales/state.js";
import { isInteractiveStepsLegendEntry } from "./scene-legend-steps.js";
import type {
  SceneDiscreteLegend,
  SceneInteractiveStepsLegendEntry,
  SceneLegend,
  SceneStepsLegend,
} from "./scene.js";
import type { CellValue } from "./table.js";

/**
 * Stable Map/Set token for discrete legend values: `encodeKey` plus `-0` ≡ `0`.
 * Shared between key indexing and filtering so signed zero never splits.
 */
export function legendValueToken(value: unknown): string {
  if (typeof value === "number" && Object.is(value, -0)) return encodeKey(0);
  return encodeKey(value);
}

export function legendFilterBinKey(bin: LegendFilterBin): string {
  return `${bin.lower}:${bin.upper}:${bin.upperInclusive ? "1" : "0"}`;
}

function reconcileByKey<T>(
  selected: readonly T[],
  catalog: readonly T[],
  keyOf: (item: T) => string,
): readonly T[] {
  const keys = new Set(catalog.map((item) => keyOf(item)));
  return selected.filter((item) => keys.has(keyOf(item)));
}

function toggleByKey<T>(
  current: readonly T[],
  target: T,
  catalog: readonly T[],
  mode: "exclude" | "include",
  multiple: boolean,
  keyOf: (item: T) => string,
): readonly T[] {
  const key = keyOf(target);
  if (!multiple) {
    return mode === "include" ? [target] : catalog.filter((item) => keyOf(item) !== key);
  }
  return current.some((item) => keyOf(item) === key)
    ? current.filter((item) => keyOf(item) !== key)
    : [...current, target];
}

/** Whether one stepped bin is selected by an include/exclude clause. */
export function isLegendBinVisible(
  bins: readonly LegendFilterBin[],
  target: LegendFilterBin,
  mode: "exclude" | "include",
): boolean {
  const key = legendFilterBinKey(target);
  const present = bins.some((bin) => legendFilterBinKey(bin) === key);
  return mode === "include" ? present : !present;
}

/** Reconcile selected bins after the available colorsteps catalog changes. */
export function reconcileLegendFilterBins(
  bins: readonly LegendFilterBin[],
  catalog: readonly LegendFilterBin[],
): readonly LegendFilterBin[] {
  return reconcileByKey(bins, catalog, legendFilterBinKey);
}

/** Toggle one stepped bin with the same include/exclude semantics as values. */
export function nextLegendFilterBins(
  current: readonly LegendFilterBin[],
  target: LegendFilterBin,
  catalog: readonly LegendFilterBin[],
  mode: "exclude" | "include",
  multiple: boolean,
): readonly LegendFilterBin[] {
  return toggleByKey(current, target, catalog, mode, multiple, legendFilterBinKey);
}

/** Build `legendValueToken` membership once per clause for O(1) visibility checks. */
export function legendFilterValueKeys(values: readonly CellValue[]): ReadonlySet<string> {
  return new Set(values.map((value) => legendValueToken(value)));
}

/** O(1) membership against a prebuilt clause token set. */
export function isLegendValueKeyVisible(
  valueKeys: ReadonlySet<string>,
  value: CellValue,
  mode: "exclude" | "include",
): boolean {
  const present = valueKeys.has(legendValueToken(value));
  return mode === "include" ? present : !present;
}

/** Single-shot visibility check (prefer `isLegendValueKeyVisible` in loops). */
export function isLegendValueVisible(
  values: readonly CellValue[],
  value: CellValue,
  mode: "exclude" | "include",
): boolean {
  return isLegendValueKeyVisible(legendFilterValueKeys(values), value, mode);
}

/** Reconcile selected discrete values after the available catalog changes. */
export function reconcileLegendFilterValues(
  values: readonly CellValue[],
  catalog: readonly CellValue[],
): readonly CellValue[] {
  return reconcileByKey(values, catalog, legendValueToken);
}

/** Return the next clause value set for one accessible "Show category" toggle. */
export function nextLegendFilterValues(
  current: readonly CellValue[],
  value: CellValue,
  catalog: readonly CellValue[],
  mode: "exclude" | "include",
  multiple: boolean,
): readonly CellValue[] {
  return toggleByKey(current, value, catalog, mode, multiple, legendValueToken);
}

export type LegendFilterModelPort = {
  readonly scene: { readonly legends: readonly SceneLegend[] };
  readonly layerFields: ReadonlyArray<ReadonlyArray<LegendMappedField> | undefined>;
  readonly layerScaledConstants: ReadonlyArray<Readonly<Record<string, unknown>> | undefined>;
  readonly scales?: LegendScaleSlots;
};

export type ResolvedLegendFilterOptions = {
  readonly mode: "exclude" | "include";
  readonly multiple: boolean;
};

export function stepBin(entry: SceneInteractiveStepsLegendEntry): LegendFilterBin {
  return {
    lower: entry.lower,
    upper: entry.upper,
    upperInclusive: entry.upperInclusive,
  };
}

export function stepFilterCatalog(
  entries: readonly SceneStepsLegend["entries"][number][],
): LegendFilterBin[] {
  return entries
    .filter((entry) => isInteractiveStepsLegendEntry(entry))
    .map((entry) => stepBin(entry));
}

/** Normalize boolean/object legend filter options (default: exclude, multiple). */
export function resolveLegendFilterOptions(
  input: boolean | LegendFilterOptions | undefined,
): ResolvedLegendFilterOptions | null {
  if (input === undefined || input === false) return null;
  if (input === true) return { mode: "exclude", multiple: true };
  return {
    mode: input.mode ?? "exclude",
    multiple: input.multiple ?? true,
  };
}

/**
 * Every layer mapped to this scale must use one field. Non-stat mappings win;
 * stat mappings are eligible only when `includeStat` is set (colorsteps).
 */
export function filterFieldFor(
  model: Pick<LegendFilterModelPort, "layerFields">,
  scale: string,
  includeStat = false,
): { readonly field: string; readonly source?: "stat" } | null {
  const raw = new Set<string>();
  const stat = new Set<string>();
  for (const layer of model.layerFields) {
    if (layer === undefined) continue;
    for (const mapped of layer) {
      if (mapped.channel !== scale) continue;
      if (mapped.source === "stat") stat.add(mapped.field);
      else raw.add(mapped.field);
    }
  }
  if (raw.size === 1) return { field: raw.values().next().value! };
  if (raw.size > 1 || !includeStat) return null;
  return stat.size === 1 ? { field: stat.values().next().value!, source: "stat" } : null;
}

/**
 * True when a layer scaled constant (`aes: { color: { value, scale: true } }`)
 * appears as a visible legend entry. Rowless annotation constants excluded from
 * the legend domain do not disable filtering.
 */
export function hasScaledConstantEntry(
  model: Pick<LegendFilterModelPort, "layerScaledConstants" | "scales">,
  legend: SceneDiscreteLegend | SceneStepsLegend,
): boolean {
  const constants = model.layerScaledConstants
    .map((values) => values?.[legend.scale])
    .filter((value): value is CellValue => value !== undefined);
  if (constants.length === 0) return false;
  if (legend.type === "steps") {
    const binned = binnedScaleForSlot(model.scales, legend.scale);
    return legend.entries.some((entry) => {
      if (!isInteractiveStepsLegendEntry(entry)) return false;
      return constants.some((value) => isValueInStepEntry(entry, value, binned));
    });
  }
  const tokens = new Set(constants.map((value) => legendValueToken(value)));
  return legend.entries.some((entry) => tokens.has(legendValueToken(entry.value)));
}
