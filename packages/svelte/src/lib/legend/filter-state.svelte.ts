/**
 * Legend-filter controller extracted from GGPlot for S2.
 *
 * Owns chart-local filter clauses, mode/capability reset effects, catalog
 * reconciliation (phased registration), and toggle/reset side effects.
 * Construction-time deriveds must NOT read `model` (declared later;
 * construction-order DAG — model is used only from late catalog effects).
 */
import type { CellValue, RenderModel } from "@ggts-sh/core";
import { encodeKey, isInteractiveStepsLegendEntry } from "@ggts-sh/core";
import type { PortableSpec } from "@ggts-sh/spec";

import {
  isLegendBinVisible,
  isLegendValueKeyVisible,
  isLegendValueVisible,
  legendFilterValueKeys,
  nextLegendFilterBins,
  nextLegendFilterValues,
  type LegendFilterClause,
  type LegendFilterEvent,
  type LegendFilterInput,
} from "./filter.js";
import {
  collectLegendFilterCatalogs,
  filterFieldFor,
  hasScaledConstantEntry,
  reconcileLegendFilterClause,
  stepBin,
  type FilterableLegendEntry,
} from "./filter-entries.js";
export type { FilterableLegendEntry } from "./filter-entries.js";
// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

const FILTERABLE_LEGEND_SCALES = [
  "color",
  "fill",
  "size",
  "linewidth",
  "alpha",
  "shape",
  "linetype",
] as const;

function isFilterableLegendScale(scale: string): scale is LegendFilterClause["scale"] {
  return (FILTERABLE_LEGEND_SCALES as readonly string[]).includes(scale);
}

type ResolvedLegendFilterOptions = {
  readonly mode: "exclude" | "include";
  readonly multiple: boolean;
};

export type LegendFilterStateDeps = {
  effectiveSpec: () => PortableSpec | null;
  /** Raw prop; options are derived internally. */
  legendFilterProp: () => LegendFilterInput;
  onlegendfilter: () => ((event: LegendFilterEvent) => void) | undefined;
  oninteraction: () => ((event: LegendFilterEvent) => void) | undefined;
  /** Stable announce sink (not a getter). */
  announce: (message: string) => void;
  /**
   * Used ONLY inside catalog effects (never at construction). Armed-getter
   * construction tests enforce this construction-order DAG contract.
   */
  model: () => RenderModel | null;
  /**
   * Live filterable entries for catalog reconcile. May close over a later
   * host `$derived` (handler/effect-only; not read at construction).
   */
  catalogEntries: () => readonly FilterableLegendEntry[];
};

export type LegendFilterState = {
  readonly options: ResolvedLegendFilterOptions | null;
  /** Effective clauses (capability-gated) — feeds the plot runtime getter. */
  readonly filters: readonly LegendFilterClause[];
  /**
   * Reset-button condition: true when any local clause exists (not merely
   * effective length — transient reconciliation can differ).
   */
  readonly hasActiveFilters: boolean;
  computeEntries(model: RenderModel | null): FilterableLegendEntry[];
  /**
   * Toggle one legend entry. Returns the post-toggle visibility so the host
   * can force the controlled checkbox DOM (Svelte's set_checked cache skips
   * writes when its last value matches, and trusted clicks can mutate
   * input.checked after the reactive flush).
   */
  toggle(target: FilterableLegendEntry, event: MouseEvent): boolean;
  reset(event: MouseEvent): void;
  setPointerType(type: string | null): void;
};

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/**
 * Create the legend-filter controller. Construction registers capability-reset,
 * mode-reset, and catalog-reconcile effects (#627).
 */
export function createLegendFilterState(deps: LegendFilterStateDeps): LegendFilterState {
  const legendFilterOptions: ResolvedLegendFilterOptions | null = $derived.by(() => {
    const legendFilter = deps.legendFilterProp();
    if (legendFilter === false) return null;
    return {
      mode: typeof legendFilter === "object" ? (legendFilter.mode ?? "exclude") : "exclude",
      multiple: typeof legendFilter === "object" ? (legendFilter.multiple ?? true) : true,
    };
  });
  let localLegendFilters = $state<LegendFilterClause[]>([]);
  let appliedLegendFilterMode = $state<"exclude" | "include" | null>(null);
  const legendCatalogFingerprints = new Map<string, string>();
  const activeLegendFilterBindings = $derived.by(() => {
    const bindings = new Set<string>();
    const effectiveSpec = deps.effectiveSpec();
    if (effectiveSpec === null) return bindings;
    for (const layer of effectiveSpec.layers) {
      for (const scale of FILTERABLE_LEGEND_SCALES) {
        const own = layer.aes?.[scale];
        // Explicit null is an unset (normalize's null-unset semantics): the
        // layer deliberately removed the plot-level binding — never inherit.
        if (own === null) continue;
        const channel = own ?? effectiveSpec.aes?.[scale];
        if (channel === null || channel === undefined) continue;
        const field = "field" in channel ? channel.field : "stat" in channel ? channel.stat : null;
        if (typeof field === "string") bindings.add(`${scale}:${field}`);
      }
    }
    return bindings;
  });
  // Equal options in a new object, or a zoom step, must not give a new list: the pipeline
  // reads this list.
  const legendFilterEnabled = $derived(legendFilterOptions !== null);
  const effectiveLegendFilters = $derived.by(() => {
    if (!legendFilterEnabled) return [];
    const active = localLegendFilters.filter((clause) =>
      activeLegendFilterBindings.has(`${clause.scale}:${clause.field}`),
    );
    return active.length === localLegendFilters.length ? localLegendFilters : active;
  });

  let legendFilterPointerType: string | null = null;

  function emitLegendFilter(event: LegendFilterEvent): void {
    deps.onlegendfilter()?.(event);
    deps.oninteraction()?.(event);
  }

  // A disabled capability or a remapped spec must never leave an invisible
  // filter active. Reset the chart-local filter set atomically so the public
  // `clear` event always describes the actual resulting state.
  $effect(() => {
    if (effectiveLegendFilters.length === localLegendFilters.length) return;
    localLegendFilters = [];
    emitLegendFilter({
      type: "legend-filter",
      phase: "clear",
      source: "programmatic",
      clause: null,
    });
    deps.announce("Legend filters reset after the filter capability changed.");
  });

  // Mode changes are controlled API changes, not reinterpretations of old
  // state. Reset active clauses so an exclude set can never become a stale
  // include set (or vice versa).
  $effect(() => {
    const mode = legendFilterOptions?.mode ?? null;
    if (appliedLegendFilterMode === null) {
      appliedLegendFilterMode = mode;
      return;
    }
    if (mode === appliedLegendFilterMode) return;
    appliedLegendFilterMode = mode;
    if (localLegendFilters.length === 0) return;
    localLegendFilters = [];
    emitLegendFilter({
      type: "legend-filter",
      phase: "clear",
      source: "programmatic",
      clause: null,
    });
    deps.announce("Legend filters reset after the filter mode changed.");
  });

  function computeEntries(model: RenderModel | null): FilterableLegendEntry[] {
    if (model === null || legendFilterOptions === null) return [];
    return model.scene.legends.flatMap((sceneLegend): FilterableLegendEntry[] => {
      if (sceneLegend.type === "discrete") {
        if (sceneLegend.interactive === false) return [];
        if (!isFilterableLegendScale(sceneLegend.scale)) return [];
        const mapping = filterFieldFor(model, sceneLegend.scale);
        if (mapping === null) return [];
        const field = mapping.field;
        if (hasScaledConstantEntry(model, sceneLegend)) return [];
        const current = localLegendFilters.find(
          (clause) => clause.scale === sceneLegend.scale && clause.field === field,
        );
        if (current === undefined) {
          return sceneLegend.entries.map((entry) => ({
            legend: sceneLegend,
            entry,
            field,
            visible: true,
          }));
        }
        // One Set per clause, then O(1) membership per entry (O(E+V) not O(E×V)).
        const valueKeys = legendFilterValueKeys(current.values);
        const mode = current.mode;
        return sceneLegend.entries.map((entry) => ({
          legend: sceneLegend,
          entry,
          field,
          visible: isLegendValueKeyVisible(valueKeys, entry.value as CellValue, mode),
        }));
      }
      if (sceneLegend.type !== "steps") return [];
      if (!isFilterableLegendScale(sceneLegend.scale)) return [];
      const legend = sceneLegend as typeof sceneLegend & {
        readonly scale: LegendFilterClause["scale"];
      };
      const entries = legend.entries.filter(isInteractiveStepsLegendEntry);
      if (entries.length === 0) return [];
      const mapping = filterFieldFor(model, legend.scale, true);
      if (mapping === null) return [];
      const field = mapping.field;
      const source = mapping.source === "stat" ? { source: "stat" as const } : {};
      if (hasScaledConstantEntry(model, legend)) return [];
      const current = localLegendFilters.find(
        (clause) => clause.scale === legend.scale && clause.field === field,
      );
      if (current === undefined || current.bins === undefined) {
        return entries.map((entry) => ({
          legend,
          entry,
          field,
          ...source,
          visible: true,
        }));
      }
      const bins = current.bins;
      const mode = current.mode;
      return entries.map((entry) => ({
        legend,
        entry,
        field,
        ...source,
        visible: isLegendBinVisible(bins, stepBin(entry), mode),
      }));
    });
  }

  function legendFilterSource(event: MouseEvent): LegendFilterEvent["source"] {
    if (event.detail === 0) return "keyboard";
    return legendFilterPointerType === "touch" ? "touch" : "pointer";
  }

  function toggle(target: FilterableLegendEntry, event: MouseEvent): boolean {
    if (legendFilterOptions === null) return target.visible;
    // Controlled checkbox: cancel the UA toggle when this still runs inside
    // the click event. Delegated/async handlers can miss that window — the
    // host forces input.checked from the returned visibility.
    event.preventDefault();
    const mode = legendFilterOptions.mode;
    const multiple = legendFilterOptions.multiple;
    const index = localLegendFilters.findIndex(
      (clause) => clause.scale === target.legend.scale && clause.field === target.field,
    );
    const current = localLegendFilters[index];
    let clause: LegendFilterClause;
    let visible: boolean;
    if (target.legend.type === "steps") {
      if (!isInteractiveStepsLegendEntry(target.entry)) return target.visible;
      const catalog = target.legend.entries
        .filter((entry) => isInteractiveStepsLegendEntry(entry))
        .map((entry) => stepBin(entry));
      const targetBin = stepBin(target.entry);
      const baseline = current?.bins ?? (mode === "include" ? catalog : []);
      const bins = nextLegendFilterBins(baseline, targetBin, catalog, mode, multiple);
      clause = Object.freeze({
        scale: target.legend.scale,
        field: target.field,
        ...(target.source === "stat" && { source: "stat" as const }),
        values: [],
        bins,
        mode,
      });
      visible = isLegendBinVisible(bins, targetBin, mode);
    } else {
      const catalog = target.legend.entries.map((entry) => entry.value as CellValue);
      const baseline = current?.values ?? (mode === "include" ? catalog : []);
      const values = nextLegendFilterValues(
        baseline,
        target.entry.value as CellValue,
        catalog,
        mode,
        multiple,
      );
      clause = Object.freeze({
        scale: target.legend.scale,
        field: target.field,
        values,
        mode,
      });
      visible = isLegendValueVisible(values, target.entry.value as CellValue, mode);
    }
    localLegendFilters =
      index < 0
        ? [...localLegendFilters, clause]
        : localLegendFilters.map((candidate, candidateIndex) =>
            candidateIndex === index ? clause : candidate,
          );
    const source = legendFilterSource(event);
    legendFilterPointerType = null;
    const filterEvent: LegendFilterEvent = Object.freeze({
      type: "legend-filter",
      phase: "change",
      source,
      clause,
    });
    emitLegendFilter(filterEvent);
    deps.announce(`${target.entry.label} ${visible ? "shown" : "hidden"}.`);
    return visible;
  }

  function reset(event: MouseEvent): void {
    if (localLegendFilters.length === 0) return;
    // Focus restoration is owned by the child component (zero DOM here).
    const source = legendFilterSource(event);
    localLegendFilters = [];
    legendFilterPointerType = null;
    emitLegendFilter(
      Object.freeze({
        type: "legend-filter",
        phase: "clear",
        source,
        clause: null,
      }),
    );
  }

  function setPointerType(type: string | null): void {
    legendFilterPointerType = type;
  }

  // Catalog changes prune values/bins that no longer exist. An emptied clause
  // is removed, so a category that disappears and later returns is visible by
  // default. resetScales() deliberately does not alter this filter state.
  $effect(() => {
    const catalogs = collectLegendFilterCatalogs(deps.catalogEntries());
    let next = localLegendFilters;
    const reconciled: Array<{
      clause: LegendFilterClause;
      removed: boolean;
    }> = [];
    // A clause whose field is still mapped but whose legend stopped being
    // filterable (second unlike field on the scale, a scaled constant, a
    // non-interactive legend) has no checkbox or reset control left — remove it
    // rather than filtering rows invisibly. Unmapped fields are handled by
    // the capability reset above.
    if (deps.model() !== null && legendFilterOptions !== null) {
      for (const clause of next.filter(
        (candidate) =>
          activeLegendFilterBindings.has(`${candidate.scale}:${candidate.field}`) &&
          !catalogs.has(`${candidate.scale}:${candidate.field}`),
      )) {
        next = next.filter((candidate) => candidate !== clause);
        reconciled.push({ clause, removed: true });
      }
    }
    for (const [key, catalog] of catalogs) {
      const fingerprint =
        catalog.kind === "bins"
          ? `${catalog.source === "stat" ? "bs:" : "br:"}${JSON.stringify(
              catalog.bins.map(
                (bin) => `${bin.lower}:${bin.upper}:${bin.upperInclusive ? "1" : "0"}`,
              ),
            )}`
          : `v:${JSON.stringify(catalog.values.map((value) => encodeKey(value)))}`;
      const priorFingerprint = legendCatalogFingerprints.get(key);
      legendCatalogFingerprints.set(key, fingerprint);
      if (priorFingerprint === undefined || priorFingerprint === fingerprint) continue;
      const index = next.findIndex((clause) => `${clause.scale}:${clause.field}` === key);
      if (index < 0) continue;
      const clause = next[index]!;
      const { clause: nextClause, removed } = reconcileLegendFilterClause(clause, catalog);
      reconciled.push({ clause: nextClause, removed });
      next = removed
        ? next.filter((_, candidateIndex) => candidateIndex !== index)
        : next.map((candidate, candidateIndex) =>
            candidateIndex === index ? nextClause : candidate,
          );
    }
    for (const key of legendCatalogFingerprints.keys())
      if (!catalogs.has(key)) legendCatalogFingerprints.delete(key);
    if (next === localLegendFilters) return;
    localLegendFilters = [...next];
    for (const { clause, removed } of reconciled)
      emitLegendFilter({
        type: "legend-filter",
        phase: removed ? "remove" : "change",
        source: "programmatic",
        clause,
      });
    deps.announce("Legend filters reconciled with the available groups.");
  });

  return {
    get options() {
      return legendFilterOptions;
    },
    get filters() {
      return effectiveLegendFilters;
    },
    get hasActiveFilters() {
      return localLegendFilters.length > 0;
    },
    computeEntries,
    toggle,
    reset,
    setPointerType,
  };
}
