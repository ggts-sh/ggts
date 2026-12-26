/**
 * Pure legend-filter state transitions: filterable entry computation, toggle/reset,
 * atomic mode/remap clears, and catalog reconciliation with programmatic events.
 *
 * Uses `readonly` TypeScript contracts without runtime `Object.freeze`.
 */
import type { PortableSpec } from "@ggts-sh/spec";

import type {
  LegendFilterBin,
  LegendFilterClause,
  LegendFilterEvent,
} from "./interaction-types.js";
import {
  filterFieldFor,
  hasScaledConstantEntry,
  isLegendBinVisible,
  isLegendValueKeyVisible,
  isLegendValueVisible,
  legendFilterBinKey,
  legendFilterValueKeys,
  legendValueToken,
  nextLegendFilterBins,
  nextLegendFilterValues,
  reconcileLegendFilterBins,
  reconcileLegendFilterValues,
  stepBin,
  stepFilterCatalog,
  type LegendFilterModelPort,
  type ResolvedLegendFilterOptions,
} from "./legend-filter-entries.js";
import { isInteractiveLegendScale } from "./legend-focus.js";
import { isInteractiveStepsLegendEntry } from "./scene-legend-steps.js";
import type {
  SceneDiscreteLegend,
  SceneInteractiveStepsLegendEntry,
  SceneLegendEntry,
  SceneStepsLegend,
} from "./scene.js";
import type { CellValue } from "./table.js";

export type FilterCatalog =
  | { readonly kind: "values"; readonly values: CellValue[] }
  | { readonly kind: "bins"; readonly bins: LegendFilterBin[]; source?: "stat" };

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
      readonly legend: SceneStepsLegend & { readonly scale: LegendFilterClause["scale"] };
      readonly entry: SceneInteractiveStepsLegendEntry;
    });

export type LegendFilterBindings = ReadonlyMap<string, ReadonlySet<string>>;

const FILTERABLE_SCALES: readonly LegendFilterClause["scale"][] = [
  "color",
  "fill",
  "size",
  "linewidth",
  "alpha",
  "shape",
  "linetype",
];

// `scale` is always one of the 7 aesthetic literals (contains no ":"), so this is injective.
const catalogKey = (scale: string, field: string): string => `${scale}:${field}`;
const hasBinding = (bindings: LegendFilterBindings, scale: string, field: string): boolean =>
  bindings.get(scale)?.has(field) === true;
const findClause = (clauses: readonly LegendFilterClause[], scale: string, field: string) =>
  clauses.findIndex((clause) => clause.scale === scale && clause.field === field);
const filterEvent = (
  phase: LegendFilterEvent["phase"],
  source: LegendFilterEvent["source"],
  clause: LegendFilterClause | null,
): LegendFilterEvent => ({ type: "legend-filter", phase, source, clause });
const stepClause = (
  scale: LegendFilterClause["scale"],
  field: string,
  source: "stat" | undefined,
  bins: readonly LegendFilterBin[],
  mode: "exclude" | "include",
): LegendFilterClause => ({
  scale,
  field,
  ...(source === "stat" && { source }),
  values: [],
  bins,
  mode,
});

/** Build the map of currently bound `(scale → fields)` from a normalized spec. */
export function activeLegendFilterBindings(spec: PortableSpec | null): LegendFilterBindings {
  const bindings = new Map<string, Set<string>>();
  if (spec === null) return bindings;
  for (const layer of spec.layers) {
    for (const scale of FILTERABLE_SCALES) {
      const own = layer.aes?.[scale];
      if (own === null) continue;
      const channel = own ?? spec.aes?.[scale];
      if (channel === null || channel === undefined) continue;
      const field = "field" in channel ? channel.field : "stat" in channel ? channel.stat : null;
      if (typeof field !== "string") continue;
      let fields = bindings.get(scale);
      if (fields === undefined) bindings.set(scale, (fields = new Set()));
      fields.add(field);
    }
  }
  return bindings;
}

/** Compute filterable discrete and stepped entries with live visibility flags. */
export function computeFilterableLegendEntries(
  model: LegendFilterModelPort | null,
  options: ResolvedLegendFilterOptions | null,
  clauses: readonly LegendFilterClause[],
): FilterableLegendEntry[] {
  if (model === null || options === null) return [];
  return model.scene.legends.flatMap((legend): FilterableLegendEntry[] => {
    if (legend.type === "ramp" || !isInteractiveLegendScale(legend.scale)) return [];
    if (legend.type === "discrete" && legend.interactive === false) return [];
    const mapping = filterFieldFor(model, legend.scale, legend.type === "steps");
    if (mapping === null || hasScaledConstantEntry(model, legend)) return [];
    const current = clauses[findClause(clauses, legend.scale, mapping.field)];
    if (legend.type === "discrete") {
      const keys = current === undefined ? null : legendFilterValueKeys(current.values);
      return legend.entries.map((entry) => ({
        legend,
        entry,
        field: mapping.field,
        visible:
          keys === null
            ? true
            : isLegendValueKeyVisible(keys, entry.value as CellValue, current!.mode),
      }));
    }
    const entries = legend.entries.filter(isInteractiveStepsLegendEntry);
    const source = mapping.source === "stat" ? { source: "stat" as const } : {};
    const typed = legend as SceneStepsLegend & { readonly scale: LegendFilterClause["scale"] };
    return entries.map((entry) => ({
      legend: typed,
      entry,
      field: mapping.field,
      ...source,
      visible:
        current?.bins === undefined
          ? true
          : isLegendBinVisible(current.bins, stepBin(entry), current.mode),
    }));
  });
}

export function collectLegendFilterCatalogs(
  entries: readonly FilterableLegendEntry[],
): Map<string, FilterCatalog> {
  const catalogs = new Map<string, FilterCatalog>();
  for (const target of entries) {
    const key = catalogKey(target.legend.scale, target.field);
    const existing = catalogs.get(key);
    if (target.legend.type === "steps") {
      if (!isInteractiveStepsLegendEntry(target.entry)) continue;
      const bin = stepBin(target.entry);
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
      clause: stepClause(clause.scale, clause.field, catalog.source, bins, clause.mode),
      removed: bins.length === 0,
    };
  }
  const values = reconcileLegendFilterValues(clause.values, catalog.values);
  return {
    clause: { scale: clause.scale, field: clause.field, values, mode: clause.mode },
    removed: values.length === 0,
  };
}

/** Apply one accessible filter toggle and produce the next clause list and event. */
export function resolveLegendFilterToggle(input: {
  readonly options: ResolvedLegendFilterOptions;
  readonly clauses: readonly LegendFilterClause[];
  readonly target: FilterableLegendEntry;
  readonly source: LegendFilterEvent["source"];
}): {
  readonly clauses: readonly LegendFilterClause[];
  readonly event: LegendFilterEvent;
  readonly visible: boolean;
  readonly announcement: string;
} | null {
  const { options, clauses, target, source } = input;
  const { mode, multiple } = options;
  const index = findClause(clauses, target.legend.scale, target.field);
  const current = clauses[index];
  let clause: LegendFilterClause;
  let visible: boolean;
  if (target.legend.type === "steps") {
    if (!isInteractiveStepsLegendEntry(target.entry)) return null;
    const catalog = stepFilterCatalog(target.legend.entries);
    const bin = stepBin(target.entry);
    const bins = nextLegendFilterBins(
      current?.bins ?? (mode === "include" ? catalog : []),
      bin,
      catalog,
      mode,
      multiple,
    );
    clause = stepClause(target.legend.scale, target.field, target.source, bins, mode);
    visible = isLegendBinVisible(bins, bin, mode);
  } else {
    const catalog = target.legend.entries.map((entry) => entry.value as CellValue);
    const values = nextLegendFilterValues(
      current?.values ?? (mode === "include" ? catalog : []),
      target.entry.value as CellValue,
      catalog,
      mode,
      multiple,
    );
    clause = { scale: target.legend.scale, field: target.field, values, mode };
    visible = isLegendValueVisible(values, target.entry.value as CellValue, mode);
  }
  return {
    clauses:
      index < 0 ? [...clauses, clause] : clauses.map((item, i) => (i === index ? clause : item)),
    visible,
    event: filterEvent("change", source, clause),
    announcement: `${target.entry.fullLabel ?? target.entry.label} ${visible ? "shown" : "hidden"}.`,
  };
}

/** Clear all active filter clauses atomically when non-empty. */
export function resolveLegendFilterReset(input: {
  readonly clauses: readonly LegendFilterClause[];
  readonly source: LegendFilterEvent["source"];
}): { readonly clauses: readonly LegendFilterClause[]; readonly event: LegendFilterEvent } | null {
  return input.clauses.length === 0
    ? null
    : { clauses: [], event: filterEvent("clear", input.source, null) };
}

/** Atomic reset on capability disable, field remap, or controlled mode flip. */
export function reconcileLegendFilterCapabilityAndMode(input: {
  readonly clauses: readonly LegendFilterClause[];
  readonly appliedMode: "exclude" | "include" | null;
  readonly options: ResolvedLegendFilterOptions | null;
  readonly bindings: LegendFilterBindings;
}): {
  readonly clauses: readonly LegendFilterClause[];
  readonly appliedMode: "exclude" | "include" | null;
  readonly events: readonly LegendFilterEvent[];
  readonly announcement: string | null;
} {
  const nextMode = input.options?.mode ?? null;
  const lostBinding =
    input.options === null
      ? input.clauses.length > 0
      : input.clauses.some((clause) => !hasBinding(input.bindings, clause.scale, clause.field));
  const modeFlipped =
    input.appliedMode !== null && nextMode !== input.appliedMode && input.clauses.length > 0;
  if (lostBinding || modeFlipped) {
    return {
      clauses: [],
      appliedMode: nextMode,
      events: [filterEvent("clear", "programmatic", null)],
      announcement: lostBinding
        ? "Legend filters reset after the filter capability changed."
        : "Legend filters reset after the filter mode changed.",
    };
  }
  return { clauses: input.clauses, appliedMode: nextMode, events: [], announcement: null };
}

function catalogFingerprint(catalog: FilterCatalog): string {
  return catalog.kind === "bins"
    ? `${catalog.source === "stat" ? "bs:" : "br:"}${JSON.stringify(catalog.bins.map(legendFilterBinKey))}`
    : `v:${JSON.stringify(catalog.values.map(legendValueToken))}`;
}

/** Reconcile active filter clauses against current legend catalogs and emit events. */
export function reconcileLegendFilterCatalogs(input: {
  readonly clauses: readonly LegendFilterClause[];
  readonly modelLoaded: boolean;
  readonly optionsActive: boolean;
  readonly bindings: LegendFilterBindings;
  readonly entries: readonly FilterableLegendEntry[];
  readonly priorFingerprints: ReadonlyMap<string, string>;
}): {
  readonly clauses: readonly LegendFilterClause[];
  readonly fingerprints: Map<string, string>;
  readonly events: readonly LegendFilterEvent[];
  readonly announcement: string | null;
} {
  const catalogs = collectLegendFilterCatalogs(input.entries);
  const fingerprints = new Map<string, string>();
  let next = input.clauses;
  const events: LegendFilterEvent[] = [];

  if (input.modelLoaded && input.optionsActive) {
    for (const clause of input.clauses) {
      if (
        hasBinding(input.bindings, clause.scale, clause.field) &&
        !catalogs.has(catalogKey(clause.scale, clause.field))
      ) {
        next = next.filter((item) => item !== clause);
        events.push(filterEvent("remove", "programmatic", clause));
      }
    }
  }
  for (const [key, catalog] of catalogs) {
    const fingerprint = catalogFingerprint(catalog);
    fingerprints.set(key, fingerprint);
    const prior = input.priorFingerprints.get(key);
    if (prior === undefined || prior === fingerprint) continue;
    const index = next.findIndex((clause) => catalogKey(clause.scale, clause.field) === key);
    if (index < 0) continue;
    const reconciled = reconcileLegendFilterClause(next[index]!, catalog);
    events.push(
      filterEvent(reconciled.removed ? "remove" : "change", "programmatic", reconciled.clause),
    );
    next = reconciled.removed
      ? next.filter((_, i) => i !== index)
      : next.map((item, i) => (i === index ? reconciled.clause : item));
  }
  return {
    clauses: next,
    fingerprints,
    events,
    announcement: events.length > 0 ? "Legend filters reconciled with the available groups." : null,
  };
}
