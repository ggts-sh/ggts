import { encodeKey, type CellValue } from "./index.js";
import type { LegendFilterBin } from "./interaction-types.js";

function legendFilterBinKey(bin: LegendFilterBin): string {
  return `${bin.lower}:${bin.upper}:${bin.upperInclusive ? "1" : "0"}`;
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
  const keys = new Set(catalog.map((bin) => legendFilterBinKey(bin)));
  return Object.freeze(bins.filter((bin) => keys.has(legendFilterBinKey(bin))));
}

/** Toggle one stepped bin with the same include/exclude semantics as values. */
export function nextLegendFilterBins(
  current: readonly LegendFilterBin[],
  target: LegendFilterBin,
  catalog: readonly LegendFilterBin[],
  mode: "exclude" | "include",
  multiple: boolean,
): readonly LegendFilterBin[] {
  const key = legendFilterBinKey(target);
  if (!multiple)
    return Object.freeze(
      mode === "include"
        ? [target]
        : catalog.filter((candidate) => legendFilterBinKey(candidate) !== key),
    );
  const found = current.some((candidate) => legendFilterBinKey(candidate) === key);
  return Object.freeze(
    found
      ? current.filter((candidate) => legendFilterBinKey(candidate) !== key)
      : [...current, target],
  );
}

/** Build encodeKey membership once per clause for O(1) visibility checks. */
export function legendFilterValueKeys(values: readonly CellValue[]): ReadonlySet<string> {
  return new Set(values.map((value) => encodeKey(value)));
}

/** O(1) membership against a prebuilt clause key set. */
export function isLegendValueKeyVisible(
  valueKeys: ReadonlySet<string>,
  value: CellValue,
  mode: "exclude" | "include",
): boolean {
  const present = valueKeys.has(encodeKey(value));
  return mode === "include" ? present : !present;
}

/** Single-shot visibility (builds a Set). Prefer `isLegendValueKeyVisible` in loops. */
export function isLegendValueVisible(
  values: readonly CellValue[],
  value: CellValue,
  mode: "exclude" | "include",
): boolean {
  return isLegendValueKeyVisible(legendFilterValueKeys(values), value, mode);
}

export function reconcileLegendFilterValues(
  values: readonly CellValue[],
  catalog: readonly CellValue[],
): readonly CellValue[] {
  const catalogKeys = legendFilterValueKeys(catalog);
  return Object.freeze(values.filter((value) => catalogKeys.has(encodeKey(value))));
}

/** Return the next clause value set for one accessible "Show category" toggle. */
export function nextLegendFilterValues(
  current: readonly CellValue[],
  value: CellValue,
  catalog: readonly CellValue[],
  mode: "exclude" | "include",
  multiple: boolean,
): readonly CellValue[] {
  const key = encodeKey(value);
  if (!multiple) {
    return Object.freeze(
      mode === "include" ? [value] : catalog.filter((candidate) => encodeKey(candidate) !== key),
    );
  }

  const baseline = current;
  const found = baseline.some((candidate) => encodeKey(candidate) === key);
  return Object.freeze(
    found ? baseline.filter((candidate) => encodeKey(candidate) !== key) : [...baseline, value],
  );
}
