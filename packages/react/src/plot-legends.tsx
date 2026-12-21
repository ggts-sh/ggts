import { useEffect, useMemo, useState } from "react";
import { encodeKey } from "@ggts-sh/core";
import {
  buildInteractiveLegendEntries,
  buildLegendEntryKeyIndexForPlot,
  findLegendPressedIdentity,
  isLegendBinVisible,
  isLegendValueKeyVisible,
  legendFilterValueKeys,
  legendIdentityKey,
  nextLegendFilterBins,
  nextLegendFilterValues,
  samePropertyKeySet,
} from "@ggts-sh/core/interaction";
import type { CellValue, RenderModel, SceneStepsLegendEntry } from "@ggts-sh/core";
import type {
  InteractiveLegendEntry,
  InteractionSource,
  LegendEntryIdentity,
  LegendFilterClause,
  LegendFocusEvent,
  PlotInteractionScope,
} from "@ggts-sh/core/interaction";
import { captureRenderError } from "./render-error.js";
import { NO_KEYS } from "./plot-inputs.js";
import type { GGPlotProps } from "./plot-props.js";
import type { LayerRegistry } from "./registry.js";

type LegendCapability = {
  focus: Map<string, boolean>;
  filter: Map<string, { mode: "include" | "exclude"; multiple: boolean }>;
};
const EMPTY_CAPABILITY: LegendCapability = { focus: new Map(), filter: new Map() };

function readLegendCapabilities(registry: LayerRegistry): LegendCapability {
  const focus = new Map<string, boolean>();
  const filter = new Map<string, { mode: "include" | "exclude"; multiple: boolean }>();
  for (const layer of registry.layers) {
    if (layer.kind === "legendFocus" && layer.value !== null) {
      focus.set(
        layer.value.channel,
        layer.value.input === true || layer.value.input.preview !== false,
      );
    }
    if (layer.kind === "legendFilter" && layer.value !== null) {
      const options = layer.value.input === true ? {} : layer.value.input;
      if (options.mode !== undefined && options.mode !== "include" && options.mode !== "exclude")
        throw new TypeError("Legend filter mode must be include or exclude");
      filter.set(layer.value.channel, {
        mode: options.mode ?? "exclude",
        multiple: options.multiple ?? true,
      });
    }
  }
  return { focus, filter };
}

type LegendFilterBin = NonNullable<LegendFilterClause["bins"]>[number];

function isStepsTarget(
  entry: InteractiveLegendEntry,
): entry is Extract<InteractiveLegendEntry, { legend: { type: "steps" } }> {
  return entry.legend.type === "steps";
}

function stepFilterBin(entry: {
  readonly lower: number;
  readonly upper: number;
  readonly upperInclusive: boolean;
}): LegendFilterBin {
  return { lower: entry.lower, upper: entry.upper, upperInclusive: entry.upperInclusive };
}

function stepFilterCatalog(entries: readonly SceneStepsLegendEntry[]): LegendFilterBin[] {
  const bins: LegendFilterBin[] = [];
  for (const entry of entries) {
    if (
      typeof entry.value === "number" &&
      typeof entry.upper === "number" &&
      typeof entry.upperInclusive === "boolean"
    )
      bins.push({ lower: entry.value, upper: entry.upper, upperInclusive: entry.upperInclusive });
  }
  return bins;
}

type LegendState = { scale: string; value: string; keys: readonly PropertyKey[] } | null;
const same = (state: LegendState, entry: InteractiveLegendEntry) =>
  state !== null &&
  state.scale === entry.legend.scale &&
  state.value === encodeKey(entry.entry.value);

export function usePlotLegends(input: {
  model: RenderModel | null;
  registry: LayerRegistry;
  revision: number;
  props: GGPlotProps;
  scope: PlotInteractionScope;
  keyForRow: (index: number) => PropertyKey | null;
  filters: readonly LegendFilterClause[];
  setFilters: (filters: readonly LegendFilterClause[]) => void;
  inspectionKeys: readonly PropertyKey[];
  deferErrors: boolean;
  deferred: boolean;
}) {
  const { model, registry, revision, props, scope, keyForRow, filters, inspectionKeys } = input;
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
          capability.focus.has(entry.legend.scale) ||
          capability.filter.has(entry.legend.scale) ||
          Boolean(props.legendFocus) ||
          Boolean(props.legendFilter),
      ),
    [allEntries, capability, props.legendFocus, props.legendFilter],
  );
  const index = useMemo(
    () =>
      buildLegendEntryKeyIndexForPlot({
        model: entries.length === 0 ? null : model,
        semanticKey: keyForRow,
      }),
    [model, keyForRow, entries.length],
  );
  const stepEntries = useMemo(() => entries.filter((entry) => isStepsTarget(entry)), [entries]);
  const stepKeyOwner = useMemo(() => {
    const owners = new Map<PropertyKey, LegendEntryIdentity | null>();
    for (const entry of stepEntries) {
      for (const key of index.get(legendIdentityKey(entry.identity)) ?? []) {
        const existing = owners.get(key);
        if (existing === undefined) owners.set(key, entry.identity);
        else if (
          existing !== null &&
          legendIdentityKey(existing) !== legendIdentityKey(entry.identity)
        )
          owners.set(key, null);
      }
    }
    return owners;
  }, [stepEntries, index]);
  const markPreviewIdentity = useMemo(() => {
    if (inspectionKeys.length === 0 || stepEntries.length === 0) return null;
    const exact = findLegendPressedIdentity({
      keys: inspectionKeys,
      entries: stepEntries,
      keyIndex: index,
      committed: null,
    });
    if (exact !== null) return exact;
    let match: LegendEntryIdentity | null = null;
    for (const key of new Set(inspectionKeys)) {
      const owner = stepKeyOwner.get(key);
      if (owner === undefined) continue;
      if (owner === null) return null;
      if (match === null) match = owner;
      else if (legendIdentityKey(match) !== legendIdentityKey(owner)) return null;
    }
    return match;
  }, [inspectionKeys, stepEntries, stepKeyOwner, index]);
  const focusEnabled = capability.focus.size > 0 || Boolean(props.legendFocus);
  const selectedEntry = entries.find((entry) => same(preview, entry));
  const controllerKeys = deferred ? undefined : props.interaction?.emphasized(scope);
  const localKeys = committed?.keys ?? NO_KEYS;
  const previewKeys =
    selectedEntry === undefined
      ? null
      : (index.get(legendIdentityKey(selectedEntry.identity)) ?? NO_KEYS);
  const emphasis = focusEnabled
    ? (previewKeys ?? controllerKeys ?? localKeys)
    : (controllerKeys ?? NO_KEYS);
  const pressedKeys = controllerKeys ?? localKeys;
  // The shared rule picks the entry: the committed one wins when its keys still match.
  // Memoized so a pointer move does not rebuild the key set.
  const pressedIdentity = useMemo(() => {
    const entry = committed === null ? undefined : allEntries.find((e) => same(committed, e));
    return findLegendPressedIdentity({
      keys: pressedKeys,
      entries: allEntries,
      keyIndex: index,
      committed:
        committed === null || entry === undefined
          ? null
          : { identity: entry.identity, keys: committed.keys },
    });
  }, [pressedKeys, allEntries, index, committed]);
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
      !capability.focus.has(entry.legend.scale) &&
      (props.legendFocus === undefined || props.legendFocus === false)
    )
      return;
    const previewAllowed =
      capability.focus.get(entry.legend.scale) ??
      (typeof props.legendFocus === "object" ? (props.legendFocus.preview ?? true) : true);
    if (!commit && !previewAllowed) return;
    const clear = commit && isPressed(entry);
    const keys = clear ? [] : (index.get(legendIdentityKey(entry.identity)) ?? []);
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
  const fieldFor = (entry: InteractiveLegendEntry): string | undefined =>
    model?.layerFields
      .flat()
      .find((field) => field.channel === entry.legend.scale && field.source !== "stat")?.field;
  const filterEntry = (entry: InteractiveLegendEntry, source: InteractionSource) => {
    const field = fieldFor(entry);
    if (field === undefined) return;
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
      clause = { scale: entry.legend.scale, field, values: [], bins, mode };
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
    const keys = entry === undefined ? [] : (index.get(legendIdentityKey(entry.identity)) ?? []);
    if (!samePropertyKeySet(keys, committed.keys)) {
      setCommitted(null);
      if (props.interaction === undefined)
        emit({ type: "legend-focus", phase: "clear", source: "programmatic" });
    }
  }, [model, index, deferred]);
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
  const previewIdentity =
    entries.find((entry) => same(preview, entry))?.identity ?? markPreviewIdentity;
  const filterEntries = entries.filter(
    (entry) => capability.filter.has(entry.legend.scale) || Boolean(props.legendFilter),
  );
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
    (entry) => capability.focus.has(entry.legend.scale) || Boolean(props.legendFocus),
  );
  return {
    error,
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
              const field = fieldFor(entry);
              if (field === undefined) {
                control = null;
              } else {
                const clause = filters.find(
                  (value) => value.scale === scale && value.field === field,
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
