/**
 * Legend-filter controller for GGPlot.
 *
 * Delegates eligibility, value tokens, toggle/reset transitions, atomic
 * mode/remap resets, and catalog reconciliation to `@ggts-sh/core/interaction`.
 * Construction-time deriveds must NOT read `model` (construction-order DAG).
 */
import type { RenderModel } from "@ggts-sh/core";
import {
  activeLegendFilterBindings,
  computeFilterableLegendEntries,
  reconcileLegendFilterCapabilityAndMode,
  reconcileLegendFilterCatalogs,
  resolveLegendFilterOptions,
  resolveLegendFilterReset,
  resolveLegendFilterToggle,
  type FilterableLegendEntry,
  type LegendFilterClause,
  type LegendFilterEvent,
  type LegendFilterInput,
  type ResolvedLegendFilterOptions,
} from "@ggts-sh/core/interaction";
import type { PortableSpec } from "@ggts-sh/spec";

export type LegendFilterStateDeps = {
  effectiveSpec: () => PortableSpec | null;
  legendFilterProp: () => LegendFilterInput;
  onlegendfilter: () => ((event: LegendFilterEvent) => void) | undefined;
  oninteraction: () => ((event: LegendFilterEvent) => void) | undefined;
  announce: (message: string) => void;
  /** Used ONLY inside catalog effects (never at construction). */
  model: () => RenderModel | null;
  /** Live filterable entries for catalog reconcile (effect-only). */
  catalogEntries: () => readonly FilterableLegendEntry[];
};

export type LegendFilterState = {
  readonly options: ResolvedLegendFilterOptions | null;
  readonly filters: readonly LegendFilterClause[];
  readonly hasActiveFilters: boolean;
  computeEntries(model: RenderModel | null): FilterableLegendEntry[];
  toggle(target: FilterableLegendEntry, event: MouseEvent): boolean;
  reset(event: MouseEvent): void;
  setPointerType(type: string | null): void;
};

/**
 * Create the legend-filter controller. Construction registers capability/mode
 * reset and catalog-reconcile effects.
 */
export function createLegendFilterState(deps: LegendFilterStateDeps): LegendFilterState {
  const legendFilterOptions: ResolvedLegendFilterOptions | null = $derived(
    resolveLegendFilterOptions(deps.legendFilterProp()),
  );
  let localLegendFilters = $state.raw<readonly LegendFilterClause[]>([]);
  let appliedLegendFilterMode = $state<"exclude" | "include" | null>(null);
  let legendCatalogFingerprints: ReadonlyMap<string, string> = new Map();
  const bindings = $derived(activeLegendFilterBindings(deps.effectiveSpec()));
  const legendFilterEnabled = $derived(legendFilterOptions !== null);
  const effectiveLegendFilters = $derived.by(() => {
    if (!legendFilterEnabled) return [];
    const active = localLegendFilters.filter(
      (clause) => bindings.get(clause.scale)?.has(clause.field) === true,
    );
    return active.length === localLegendFilters.length ? localLegendFilters : active;
  });

  let legendFilterPointerType: string | null = null;

  function emitLegendFilter(event: LegendFilterEvent): void {
    deps.onlegendfilter()?.(event);
    deps.oninteraction()?.(event);
  }

  $effect(() => {
    const result = reconcileLegendFilterCapabilityAndMode({
      clauses: localLegendFilters,
      appliedMode: appliedLegendFilterMode,
      options: legendFilterOptions,
      bindings,
    });
    if (result.appliedMode !== appliedLegendFilterMode) {
      appliedLegendFilterMode = result.appliedMode;
    }
    if (result.events.length === 0) return;
    localLegendFilters = result.clauses;
    for (const event of result.events) emitLegendFilter(event);
    if (result.announcement !== null) deps.announce(result.announcement);
  });

  function computeEntries(model: RenderModel | null): FilterableLegendEntry[] {
    return computeFilterableLegendEntries(model, legendFilterOptions, localLegendFilters);
  }

  function legendFilterSource(event: MouseEvent): LegendFilterEvent["source"] {
    if (event.detail === 0) return "keyboard";
    return legendFilterPointerType === "touch" ? "touch" : "pointer";
  }

  function toggle(target: FilterableLegendEntry, event: MouseEvent): boolean {
    if (legendFilterOptions === null) return target.visible;
    event.preventDefault();
    const source = legendFilterSource(event);
    const result = resolveLegendFilterToggle({
      options: legendFilterOptions,
      clauses: localLegendFilters,
      target,
      source,
    });
    if (result === null) return target.visible;
    localLegendFilters = result.clauses;
    legendFilterPointerType = null;
    emitLegendFilter(result.event);
    deps.announce(result.announcement);
    return result.visible;
  }

  function reset(event: MouseEvent): void {
    const result = resolveLegendFilterReset({
      clauses: localLegendFilters,
      source: legendFilterSource(event),
    });
    if (result === null) return;
    localLegendFilters = result.clauses;
    legendFilterPointerType = null;
    emitLegendFilter(result.event);
  }

  function setPointerType(type: string | null): void {
    legendFilterPointerType = type;
  }

  $effect(() => {
    const result = reconcileLegendFilterCatalogs({
      clauses: localLegendFilters,
      modelLoaded: deps.model() !== null,
      optionsActive: legendFilterOptions !== null,
      bindings,
      entries: deps.catalogEntries(),
      priorFingerprints: legendCatalogFingerprints,
    });
    legendCatalogFingerprints = result.fingerprints;
    if (result.events.length === 0) return;
    localLegendFilters = result.clauses;
    for (const event of result.events) emitLegendFilter(event);
    if (result.announcement !== null) deps.announce(result.announcement);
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
