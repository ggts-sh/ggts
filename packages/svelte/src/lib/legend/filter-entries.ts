import type {
  CellValue,
  RenderModel,
  SceneDiscreteLegend,
  SceneInteractiveStepsLegendEntry,
  SceneLegendEntry,
  SceneStepsLegend,
} from "@ggts-sh/core";
import { cellToNumber, encodeKey, isInteractiveStepsLegendEntry } from "@ggts-sh/core";

import {
  reconcileLegendFilterBins,
  reconcileLegendFilterValues,
  type LegendFilterBin,
  type LegendFilterClause,
} from "./filter.js";

type InteractiveLegendScale = LegendFilterClause["scale"];

export type FilterCatalog =
  | { kind: "values"; values: CellValue[] }
  | { kind: "bins"; bins: LegendFilterBin[]; source?: "stat" };

type FilterableLegendEntryBase = {
  readonly field: string;
  readonly source?: "stat";
  readonly visible: boolean;
};

export type FilterableLegendEntry =
  | (FilterableLegendEntryBase & {
      readonly legend: SceneDiscreteLegend;
      readonly entry: SceneLegendEntry;
    })
  | (FilterableLegendEntryBase & {
      readonly legend: SceneStepsLegend & { readonly scale: InteractiveLegendScale };
      readonly entry: SceneInteractiveStepsLegendEntry;
    });

export function stepBin(entry: SceneInteractiveStepsLegendEntry): LegendFilterBin {
  return Object.freeze({
    lower: entry.lower,
    upper: entry.upper,
    upperInclusive: entry.upperInclusive,
  });
}

/**
 * Every layer mapped to this scale must use one field. Non-stat mappings win;
 * stat mappings are eligible only when `includeStat` is set (colorsteps).
 */
export function filterFieldFor(
  model: RenderModel,
  scale: string,
  includeStat = false,
): { readonly field: string; readonly source?: "stat" } | null {
  const raw = new Set<string>();
  const stat = new Set<string>();
  for (const mapped of model.layerFields.flat()) {
    if (mapped.channel !== scale) continue;
    if (mapped.source === "stat") stat.add(mapped.field);
    else raw.add(mapped.field);
  }
  if (raw.size === 1) return { field: raw.values().next().value! };
  if (raw.size > 1 || !includeStat) return null;
  return stat.size === 1 ? { field: stat.values().next().value!, source: "stat" } : null;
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
  if (legend.type === "steps") {
    const resolved =
      legend.scale === "color" || legend.scale === "fill" ? model.scales[legend.scale] : null;
    return legend.entries.some((entry) => {
      if (!isInteractiveStepsLegendEntry(entry)) return false;
      return constants.some((value) => {
        if (resolved?.kind === "binned") {
          const binIndex = resolved.scale.binIndexOf(value);
          return (
            binIndex !== undefined &&
            resolved.scale.breaks[binIndex] === entry.lower &&
            resolved.scale.breaks[binIndex + 1] === entry.upper
          );
        }
        const numeric = cellToNumber(value);
        return (
          Number.isFinite(numeric) &&
          numeric >= entry.lower &&
          (numeric < entry.upper || (numeric === entry.upper && entry.upperInclusive))
        );
      });
    });
  }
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
      if (existing?.kind === "bins") {
        existing.bins.push(bin);
        if (target.source === "stat") existing.source = "stat";
      } else {
        catalogs.set(key, {
          kind: "bins",
          bins: [bin],
          ...(target.source === "stat" && { source: "stat" as const }),
        });
      }
    } else {
      const value = target.entry.value as CellValue;
      const existing = catalogs.get(key);
      if (existing?.kind === "values") existing.values.push(value);
      else catalogs.set(key, { kind: "values", values: [value] });
    }
  }
  return catalogs;
}

/**
 * Reconcile one clause against the current catalog. A discrete catalog drops
 * stale bins and stat provenance; a binned catalog always clears values.
 */
export function reconcileLegendFilterClause(
  clause: LegendFilterClause,
  catalog: FilterCatalog,
): { readonly clause: LegendFilterClause; readonly removed: boolean } {
  if (catalog.kind === "bins") {
    const bins = reconcileLegendFilterBins(clause.bins ?? [], catalog.bins);
    return {
      clause: Object.freeze({
        scale: clause.scale,
        field: clause.field,
        ...(catalog.source === "stat" && { source: "stat" as const }),
        values: [],
        bins,
        mode: clause.mode,
      }),
      removed: bins.length === 0,
    };
  }
  const values = reconcileLegendFilterValues(clause.values, catalog.values);
  return {
    clause: Object.freeze({
      scale: clause.scale,
      field: clause.field,
      values,
      mode: clause.mode,
    }),
    removed: values.length === 0,
  };
}
