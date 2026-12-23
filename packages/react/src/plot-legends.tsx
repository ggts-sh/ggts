import { useEffect, useMemo, useState, type ReactNode } from "react";
import { encodeKey } from "@ggts-sh/core";
import {
  buildInteractiveLegendEntries,
  buildLegendEntryKeyIndexForPlot,
  createLegendMarkPreview,
  findLegendPressedIdentity,
  isLegendBinVisible,
  isLegendValueKeyVisible,
  legendFilterValueKeys,
  legendIdentityKey,
  nextLegendFilterBins,
  nextLegendFilterValues,
  reconcileLegendFilterBins,
  reconcileLegendFilterValues,
  samePropertyKeySet,
} from "@ggts-sh/core/interaction";
import type { CellValue, RenderModel } from "@ggts-sh/core";
import type {
  InteractiveLegendEntry,
  InteractionDiagnostic,
  InteractionSource,
  LegendEntryIdentity,
  LegendFilterClause,
  LegendFocusEvent,
  PlotInspectionChange,
  PlotInteractionScope,
} from "@ggts-sh/core/interaction";
import { captureRenderError, type CapturedError } from "./render-error.js";
import { NO_KEYS } from "./plot-inputs.js";
import type { GGPlotProps } from "./plot-props.js";
import type { LayerRegistry } from "./registry.js";
import {
  collectLegendDiagnostics,
  EMPTY_CAPABILITY,
  focusPreviewEntries,
  legendFocusEnabled,
  legendFocusPreviewAllowed,
  readLegendCapabilities,
} from "./plot-legend-capabilities.js";
import {
  buildLegendFilterFields,
  isStepsTarget,
  sameLegendFilterClause,
  stepFilterBin,
  stepFilterCatalog,
  type LegendFilterBin,
} from "./plot-legend-filters.js";
type LegendState = { scale: string; value: string; keys: readonly PropertyKey[] } | null;
const same = (state: LegendState, entry: InteractiveLegendEntry) =>
  state !== null &&
  state.scale === entry.legend.scale &&
  state.value === encodeKey(entry.entry.value);

export type PlotLegendsState = {
  readonly error: CapturedError | null;
  readonly diagnostics: readonly InteractionDiagnostic[];
  readonly emphasis: readonly PropertyKey[];
  readonly entries: readonly InteractiveLegendEntry[];
  readonly focusEntries: readonly InteractiveLegendEntry[];
  readonly previewIdentity: LegendEntryIdentity | null;
  readonly pressedIdentity: LegendEntryIdentity | null;
  readonly focusEntry: (
    entry: InteractiveLegendEntry,
    source: InteractionSource,
    commit: boolean,
  ) => void;
  readonly clearPreview: (source: InteractionSource) => void;
  readonly clearFocus: (source?: InteractionSource) => void;
  readonly controls: ReactNode;
};

export function usePlotLegends(input: {
  model: RenderModel | null;
  /** New when the marks are not the same, so that more than their places changed. */
  marks: object | null;
  /** The part of the run that all sizes share. */
  prepared: unknown;
  registry: LayerRegistry;
  revision: number;
  props: GGPlotProps;
  scope: PlotInteractionScope;
  keyForRow: (index: number) => PropertyKey | null;
  filters: readonly LegendFilterClause[];
  setFilters: (filters: readonly LegendFilterClause[]) => void;
  inspection: PlotInspectionChange<Record<string, CellValue>, PropertyKey> | null;
  deferErrors: boolean;
  deferred: boolean;
}): PlotLegendsState {
  const { model, registry, revision, props, scope, keyForRow, filters, inspection } = input;
  const [committed, setCommitted] = useState<LegendState>(null);
  const [preview, setPreview] = useState<LegendState>(null);
  const capabilityResult = useMemo(
    () =>
      captureRenderError(
        () => readLegendCapabilities(registry),
        EMPTY_CAPABILITY,
        input.deferErrors,
      ),
    [registry, revision, input.deferErrors],
  );
  const capability = capabilityResult.value;
  const error = capabilityResult.error;
  const deferred = input.deferred || error !== null;
  const allEntries = useMemo(
    () => (model === null ? [] : buildInteractiveLegendEntries(model.scene.legends)),
    [model],
  );
  const entries = useMemo(
    () =>
      allEntries.filter(
        (entry) =>
          capability.focus.channels.has(entry.legend.scale) ||
          capability.filter.has(entry.legend.scale) ||
          Boolean(props.legendFocus) ||
          Boolean(props.legendFilter),
      ),
    [allEntries, capability, props.legendFocus, props.legendFilter],
  );
  const filterEntries = useMemo(
    () =>
      entries.filter(
        (entry) => capability.filter.has(entry.legend.scale) || Boolean(props.legendFilter),
      ),
    [entries, capability.filter, props.legendFilter],
  );
  const filterFields = buildLegendFilterFields(model, filterEntries);
  // The index reads every mark, so it waits for the first use of a legend entry or mark.
  // One index serves all sizes with the same marks.
  const indexOf = useMemo(() => {
    let index: ReturnType<typeof buildLegendEntryKeyIndexForPlot> | undefined;
    return (current: RenderModel | null) =>
      (index ??= buildLegendEntryKeyIndexForPlot({
        model: entries.length === 0 ? null : current,
        semanticKey: keyForRow,
      }));
  }, [input.marks, keyForRow, entries.length]);
  const keyIndex = () => indexOf(model);
  const previewEntries = useMemo(
    () => focusPreviewEntries(entries, capability, props),
    [entries, capability, props.legendFocus],
  );
  const markPreview = useMemo(() => createLegendMarkPreview(), []);
  const markPreviewIdentity = useMemo(
    () =>
      inspection === null || previewEntries.length === 0
        ? null
        : markPreview(inspection, previewEntries, keyIndex()),
    [markPreview, inspection, previewEntries, indexOf],
  );
  const focusEnabled = legendFocusEnabled(capability, props.legendFocus);
  const selectedEntry = entries.find((entry) => same(preview, entry));
  const controllerKeys = deferred ? undefined : props.interaction?.emphasized(scope);
  const localKeys = committed?.keys ?? NO_KEYS;
  const previewKeys =
    selectedEntry === undefined
      ? null
      : (keyIndex().get(legendIdentityKey(selectedEntry.identity)) ?? NO_KEYS);
  const emphasis = focusEnabled
    ? (previewKeys ?? controllerKeys ?? localKeys)
    : (controllerKeys ?? NO_KEYS);
  const pressedKeys = controllerKeys ?? localKeys;
  // The shared rule picks the entry: the committed one wins when its keys still match.
  // Memoized so a pointer move does not rebuild the key set.
  const pressedIdentity = useMemo(() => {
    if (pressedKeys.length === 0) return null;
    const entry = committed === null ? undefined : allEntries.find((e) => same(committed, e));
    return findLegendPressedIdentity({
      keys: pressedKeys,
      entries: allEntries,
      keyIndex: keyIndex(),
      committed:
        committed === null || entry === undefined
          ? null
          : { identity: entry.identity, keys: committed.keys },
    });
  }, [pressedKeys, allEntries, indexOf, committed]);
  const isPressed = (entry: InteractiveLegendEntry) =>
    pressedIdentity !== null &&
    legendIdentityKey(entry.identity) === legendIdentityKey(pressedIdentity);
  const emit = (event: LegendFocusEvent) => {
    props.onlegendfocus?.(event);
    props.oninteraction?.(event);
  };
  const focusEntry = (
    entry: InteractiveLegendEntry,
    source: InteractionSource,
    commit: boolean,
  ) => {
    if (
      !capability.focus.channels.has(entry.legend.scale) &&
      (props.legendFocus === undefined || props.legendFocus === false)
    )
      return;
    if (!commit && !legendFocusPreviewAllowed(capability.focus, props.legendFocus)) return;
    const clear = commit && isPressed(entry);
    const keys = clear ? [] : (keyIndex().get(legendIdentityKey(entry.identity)) ?? []);
    const state = clear
      ? null
      : { scale: entry.legend.scale, value: encodeKey(entry.entry.value), keys };
    if (commit) {
      setCommitted(state);
      setPreview(null);
    } else setPreview(state);
    if (commit) props.interaction?.setEmphasis(keys, { scope, source });
    emit(
      clear
        ? { type: "legend-focus", phase: "clear", source }
        : {
            type: "legend-focus",
            phase: "change",
            state: commit ? "committed" : "transient",
            source,
            scale: entry.legend.scale,
            value: entry.entry.value as CellValue,
            label: entry.entry.fullLabel ?? entry.entry.label,
            keys,
          },
    );
  };
  const clearPreview = (source: InteractionSource) => {
    if (preview === null) return;
    setPreview(null);
    if (committed === null) emit({ type: "legend-focus", phase: "clear", source });
  };
  const clearFocus = (source: InteractionSource = "programmatic") => {
    setPreview(null);
    setCommitted(null);
    props.interaction?.clearEmphasis({ scope, source });
    emit({ type: "legend-focus", phase: "clear", source });
  };
  const filterEntry = (entry: InteractiveLegendEntry, source: InteractionSource) => {
    const mapping = filterFields.get(legendIdentityKey(entry.identity)) ?? null;
    if (mapping === null) return;
    const { field } = mapping;
    const options =
      capability.filter.get(entry.legend.scale) ??
      (typeof props.legendFilter === "object" ? props.legendFilter : {});
    const mode = options.mode ?? "exclude";
    const prior = filters.find(
      (clause) => clause.scale === entry.legend.scale && clause.field === field,
    );
    let clause: LegendFilterClause;
    if (isStepsTarget(entry)) {
      const catalog = stepFilterCatalog(entry.legend.entries);
      const bins = nextLegendFilterBins(
        prior?.bins ?? (mode === "include" ? catalog : []),
        stepFilterBin(entry.entry),
        catalog,
        mode,
        options.multiple ?? true,
      );
      clause = {
        scale: entry.legend.scale,
        field,
        ...(mapping.source === "stat" ? { source: mapping.source } : {}),
        values: [],
        bins,
        mode,
      };
    } else {
      const catalog = entry.legend.entries.map((value) => value.value as CellValue);
      const values = nextLegendFilterValues(
        prior?.values ?? (mode === "include" ? catalog : []),
        entry.entry.value as CellValue,
        catalog,
        mode,
        options.multiple ?? true,
      );
      clause = { scale: entry.legend.scale, field, values, mode };
    }
    input.setFilters([
      ...filters.filter((value) => value.scale !== clause.scale || value.field !== field),
      clause,
    ]);
    const event = { type: "legend-filter" as const, phase: "change" as const, source, clause };
    props.onlegendfilter?.(event);
    props.oninteraction?.(event);
  };
  useEffect(() => {
    if (deferred || committed === null) return;
    const entry = entries.find((item) => same(committed, item));
    const keys =
      entry === undefined ? [] : (keyIndex().get(legendIdentityKey(entry.identity)) ?? []);
    if (!samePropertyKeySet(keys, committed.keys)) {
      setCommitted(null);
      if (props.interaction === undefined)
        emit({ type: "legend-focus", phase: "clear", source: "programmatic" });
    }
  }, [model, indexOf, deferred]);
  useEffect(() => {
    if (deferred || focusEnabled) return;
    setPreview(null);
    setCommitted(null);
  }, [focusEnabled, deferred]);
  useEffect(() => {
    if (
      deferred ||
      filters.every((clause) => capability.filter.has(clause.scale) || Boolean(props.legendFilter))
    )
      return;
    // Reset atomically, matching the Svelte host: removed controls cannot
    // leave hidden row filters behind, including when another guide remains.
    input.setFilters([]);
    const event = {
      type: "legend-filter" as const,
      phase: "clear" as const,
      source: "programmatic" as const,
      clause: null,
    };
    props.onlegendfilter?.(event);
    props.oninteraction?.(event);
  }, [capability.filter, props.legendFilter, filters, deferred]);
  useEffect(() => {
    if (deferred || model === null || filters.length === 0) return;
    let changed = false;
    const next = filters.flatMap((clause) => {
      if (
        !capability.filter.has(clause.scale) &&
        props.legendFilter !== true &&
        typeof props.legendFilter !== "object"
      )
        return [clause];
      const entry = filterEntries.find((candidate) => {
        if (candidate.legend.scale !== clause.scale) return false;
        return filterFields.get(legendIdentityKey(candidate.identity))?.field === clause.field;
      });
      if (entry === undefined) {
        changed = true;
        return [];
      }
      const mapping = filterFields.get(legendIdentityKey(entry.identity));
      if (isStepsTarget(entry)) {
        const bins = reconcileLegendFilterBins(
          clause.bins ?? [],
          stepFilterCatalog(entry.legend.entries),
        );
        if (bins.length === 0) {
          changed = true;
          return [];
        }
        const nextClause: LegendFilterClause = {
          scale: clause.scale,
          field: clause.field,
          ...(mapping?.source === "stat" ? { source: "stat" as const } : {}),
          values: [],
          bins,
          mode: clause.mode,
        };
        if (!sameLegendFilterClause(nextClause, clause)) changed = true;
        return [nextClause];
      }
      const values = reconcileLegendFilterValues(
        clause.values,
        entry.legend.entries.map((candidate) => candidate.value as CellValue),
      );
      if (values.length === 0) {
        changed = true;
        return [];
      }
      const nextClause: LegendFilterClause = {
        scale: clause.scale,
        field: clause.field,
        values,
        mode: clause.mode,
      };
      if (!sameLegendFilterClause(nextClause, clause)) changed = true;
      return [nextClause];
    });
    if (changed) input.setFilters(next);
  }, [
    model,
    filterEntries,
    filterFields,
    filters,
    capability,
    props.legendFilter,
    deferred,
    input,
  ]);
  // A new size does not report again.
  const diagnostics = useMemo(
    () => collectLegendDiagnostics(model, capability, props),
    [input.prepared, capability, props.legendFocus, props.legendFilter],
  );
  const previewIdentity =
    entries.find((entry) => same(preview, entry))?.identity ?? markPreviewIdentity;
  const filterControls = new Map<
    string,
    {
      visibility: {
        keys: ReadonlySet<string>;
        bins: readonly LegendFilterBin[];
        mode: LegendFilterClause["mode"];
      } | null;
    } | null
  >();
  const focusEntries = entries.filter(
    (entry) => capability.focus.channels.has(entry.legend.scale) || Boolean(props.legendFocus),
  );
  return {
    error,
    diagnostics,
    emphasis,
    entries,
    focusEntries,
    previewIdentity,
    pressedIdentity,
    focusEntry,
    clearPreview,
    clearFocus,
    controls:
      filterEntries.length === 0 && filters.length === 0 ? null : (
        <div
          className="gg-legend-controls"
          aria-label="Legend controls"
          style={{ display: "flex", flexWrap: "wrap", gap: 8, lineHeight: 1.4 }}
        >
          {filterEntries.map((entry) => {
            const identity = legendIdentityKey(entry.identity);
            const scale = entry.legend.scale;
            let control = filterControls.get(scale);
            if (control === undefined) {
              const mapping = filterFields.get(identity) ?? null;
              if (mapping === null) {
                control = null;
              } else {
                const clause = filters.find(
                  (value) => value.scale === scale && value.field === mapping.field,
                );
                control = {
                  visibility:
                    clause === undefined
                      ? null
                      : {
                          keys: legendFilterValueKeys(clause.values),
                          bins: clause.bins ?? [],
                          mode: clause.mode,
                        },
                };
              }
              filterControls.set(scale, control);
            }
            if (control === null) return null;
            const { visibility } = control;
            const visible =
              visibility === null ||
              (isStepsTarget(entry)
                ? isLegendBinVisible(visibility.bins, stepFilterBin(entry.entry), visibility.mode)
                : isLegendValueKeyVisible(
                    visibility.keys,
                    entry.entry.value as CellValue,
                    visibility.mode,
                  ));
            return (
              <label
                key={identity}
                style={{ display: "inline-flex", alignItems: "center", minHeight: 44, gap: 6 }}
              >
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={(event) => {
                    filterEntry(
                      entry,
                      event.nativeEvent instanceof PointerEvent ? "pointer" : "keyboard",
                    );
                  }}
                />
                Show {entry.entry.fullLabel ?? entry.entry.label}
              </label>
            );
          })}
          {filters.length > 0 && (
            <button
              type="button"
              onClick={() => {
                input.setFilters([]);
                const event = {
                  type: "legend-filter" as const,
                  phase: "clear" as const,
                  source: "pointer" as const,
                  clause: null,
                };
                props.onlegendfilter?.(event);
                props.oninteraction?.(event);
              }}
            >
              Reset legend filters
            </button>
          )}
        </div>
      ),
  };
}
