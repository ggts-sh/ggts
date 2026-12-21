import type { ColorScaleSpec } from "@ggts-sh/spec";

import type { LegendFilterBin } from "./interaction-types.js";
import {
  findSortedBinIndex,
  type BinnedRuntimeSemantics,
} from "./pipeline/scale-color-binned-core.js";
import { createRegisteredBinnedRuntimeSemantics } from "./pipeline/runtime-binned-semantics.js";
import { encodeKey } from "./scales/state.js";
import { cellToNumber, type CellValue } from "./table.js";

export type RuntimeRowFilterMode = "exclude" | "include";

/** Normalized color/fill configs for semantic binned filter membership. */
export type RuntimeRowFilterScaleConfigs = Readonly<{
  readonly color?: ColorScaleSpec;
  readonly fill?: ColorScaleSpec;
}>;

/**
 * One data-changing filter produced by an interactive discrete legend.
 * Values stay raw and typed; display labels are never used as identity.
 */
export interface RuntimeRowFilterClause {
  readonly scale: "color" | "fill" | "size" | "linewidth" | "alpha" | "shape" | "linetype";
  readonly field: string;
  readonly source?: "stat";
  readonly values: readonly CellValue[];
  readonly bins?: readonly LegendFilterBin[];
  readonly mode: RuntimeRowFilterMode;
}

export type RuntimeRowIndexFilter = (rowIndex: number) => boolean;

/**
 * Compile typed clauses against columnar storage. Clauses compose with AND.
 * Only referenced columns are resolved, once per distinct field; no row
 * objects are built. The returned predicate snapshots caller-owned arrays so
 * mutation cannot change a render already in progress.
 *
 * Equality is {@link encodeKey} (Date by getTime, NaN ≡ NaN; ±0 distinct) —
 * the same tokens used by discrete scale assignment.
 */
export function compileRuntimeRowIndexFilter(
  clauses: readonly RuntimeRowFilterClause[],
  column: (field: string) => readonly CellValue[],
  scaleConfigs?: RuntimeRowFilterScaleConfigs,
): RuntimeRowIndexFilter {
  const columns = new Map<string, readonly CellValue[]>();
  const binnedByScaleField = new Map<string, BinnedRuntimeSemantics | null>();
  const compiled = clauses.map((clause) => {
    let values = columns.get(clause.field);
    if (values === undefined) {
      values = column(clause.field);
      columns.set(clause.field, values);
    }
    const rawBins = clause.bins?.toSorted((a, b) => a.lower - b.lower);
    let bins = rawBins;
    let coordinateOf: ((value: unknown) => number | undefined) | undefined;
    if (rawBins !== undefined) {
      const binnedName =
        clause.scale === "color" || clause.scale === "fill" ? clause.scale : undefined;
      const config = binnedName === undefined ? undefined : scaleConfigs?.[binnedName];
      if (binnedName !== undefined && config !== undefined) {
        const cacheKey = `${binnedName}:${clause.field}`;
        let semantics = binnedByScaleField.get(cacheKey);
        if (semantics === undefined) {
          semantics = createRegisteredBinnedRuntimeSemantics({
            name: binnedName,
            config,
            column: values,
          });
          binnedByScaleField.set(cacheKey, semantics);
        }
        const resolved = semantics;
        if (resolved !== null) {
          bins = rawBins.flatMap((bin) => {
            const lower = resolved.transform.forward(bin.lower);
            const upper = resolved.transform.forward(bin.upper);
            return Number.isFinite(lower) && Number.isFinite(upper)
              ? [{ lower, upper, upperInclusive: bin.upperInclusive }]
              : [];
          });
          coordinateOf = (value) => resolved.transformedValueOf(value);
        }
      }
      coordinateOf ??= (value) => {
        const numeric = cellToNumber(value as CellValue);
        return Number.isFinite(numeric) ? numeric : undefined;
      };
    }
    return {
      column: values,
      mode: clause.mode,
      values: new Set(clause.values.map(encodeKey)),
      bins,
      coordinateOf,
    };
  });
  if (compiled.length === 0) return () => true;
  return (rowIndex) =>
    compiled.every((clause) => {
      const value = rowIndex < clause.column.length ? clause.column[rowIndex]! : null;
      let included: boolean;
      if (clause.bins === undefined) {
        included = clause.values.has(encodeKey(value));
      } else {
        const coordinate = clause.coordinateOf?.(value);
        if (coordinate === undefined) return clause.mode === "exclude";
        included = findSortedBinIndex(clause.bins, coordinate) !== undefined;
      }
      return clause.mode === "include" ? included : !included;
    });
}
