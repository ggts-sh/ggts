import type {
  CellValue,
  RenderModel,
  SceneDiscreteLegend,
  SceneInteractiveStepsLegendEntry,
  SceneLegendEntry,
  SceneStepsLegend,
} from "@ggts-sh/core";
import { cellToNumber, encodeKey, isInteractiveStepsLegendEntry } from "@ggts-sh/core";

import type { LegendFilterBin } from "./filter.js";

export type FilterCatalog =
  | { kind: "values"; values: CellValue[] }
  | { kind: "bins"; bins: LegendFilterBin[] };

export type FilterableLegendEntry =
  | {
      readonly legend: SceneDiscreteLegend;
      readonly entry: SceneLegendEntry;
      readonly field: string;
      readonly visible: boolean;
    }
  | {
      readonly legend: SceneStepsLegend;
      readonly entry: SceneInteractiveStepsLegendEntry;
      readonly field: string;
      readonly visible: boolean;
    };

export function stepBin(entry: SceneInteractiveStepsLegendEntry): LegendFilterBin {
  return Object.freeze({
    lower: entry.lower,
    upper: entry.upper,
    upperInclusive: entry.upperInclusive,
  });
}

/** Every layer mapped to this scale must use one non-stat field. */
export function filterFieldFor(model: RenderModel, scale: string): string | null {
  const fields = new Set(
    model.layerFields
      .flat()
      .filter((mapped) => mapped.channel === scale && mapped.source !== "stat")
      .map((mapped) => mapped.field),
  );
  return fields.size === 1 ? (fields.values().next().value ?? null) : null;
}

/**
 * A scaled constant (aes { value, scale: true }) feeds this legend without a
 * field: toggling its entry would filter an unrelated field while the
 * constant-colored layer stays rendered. Keep it static — but only when that
 * constant is actually a *visible* legend entry. Rowless annotation constants
 * train the scale and appear on layerScaledConstants for focus/index, yet are
 * excluded from the interactive legend domain (#598); those must not disable
 * filters.
 */
export function hasScaledConstantEntry(
  model: RenderModel,
  legend: SceneDiscreteLegend | SceneStepsLegend,
): boolean {
  const constants = model.layerScaledConstants
    .map((values) => values[legend.scale])
    .filter((value): value is CellValue => value !== undefined);
  if (constants.length === 0) return false;
  if (legend.type === "steps")
    return legend.entries.some((entry) => {
      if (!isInteractiveStepsLegendEntry(entry)) return false;
      return constants.some((value) => {
        const numeric = cellToNumber(value);
        return (
          Number.isFinite(numeric) &&
          numeric >= entry.lower &&
          (numeric < entry.upper || (numeric === entry.upper && entry.upperInclusive))
        );
      });
    });
  const scaledConstantKeys = new Set(constants.map((value) => encodeKey(value)));
  return legend.entries.some((entry) => scaledConstantKeys.has(encodeKey(entry.value)));
}

export function collectLegendFilterCatalogs(
  entries: readonly FilterableLegendEntry[],
): Map<string, FilterCatalog> {
  const catalogs = new Map<string, FilterCatalog>();
  for (const target of entries) {
    const key = `${target.legend.scale}:${target.field}`;
    if (target.legend.type === "steps") {
      if (!isInteractiveStepsLegendEntry(target.entry)) continue;
      const bin = stepBin(target.entry);
      const existing = catalogs.get(key);
      if (existing?.kind === "bins") existing.bins.push(bin);
      else catalogs.set(key, { kind: "bins", bins: [bin] });
    } else {
      const value = target.entry.value as CellValue;
      const existing = catalogs.get(key);
      if (existing?.kind === "values") existing.values.push(value);
      else catalogs.set(key, { kind: "values", values: [value] });
    }
  }
  return catalogs;
}
