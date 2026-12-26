import {
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import { filterEntriesByChannels, type ResolvedLegendCapabilities } from "@ggts-sh/compose";
import type { RenderModel } from "@ggts-sh/core";
import {
  activeLegendFilterBindings,
  computeFilterableLegendEntries,
  legendValueToken,
  reconcileLegendFilterCapabilityAndMode,
  reconcileLegendFilterCatalogs,
  resolveLegendFilterOptions,
  resolveLegendFilterReset,
  resolveLegendFilterToggle,
  themeTokensToCssVars,
  type FilterableLegendEntry,
  type LegendFilterClause,
  type LegendFilterEvent,
} from "@ggts-sh/core/interaction";
import type { PortableSpec } from "@ggts-sh/spec";

import { ensureReactPlotChrome } from "./plot-chrome.js";
import type { GGPlotProps } from "./plot-props.js";

export const EMPTY_FILTERS: readonly LegendFilterClause[] = [];

function legendFilterSource(
  detail: number,
  pointerType: string | null,
): LegendFilterEvent["source"] {
  if (detail === 0) return "keyboard";
  return pointerType === "touch" ? "touch" : "pointer";
}

export function resolveEffectiveLegendFilters(input: {
  readonly filters: readonly LegendFilterClause[];
  readonly capability: ResolvedLegendCapabilities["filter"];
  readonly effectiveSpec: PortableSpec | null;
}): readonly LegendFilterClause[] {
  if (input.filters.length === 0) return EMPTY_FILTERS;
  if (input.capability.configInput === false) return EMPTY_FILTERS;
  if (input.effectiveSpec === null) return input.filters;
  const bindings = activeLegendFilterBindings(input.effectiveSpec);
  const active = input.filters.filter(
    (clause) => bindings.get(clause.scale)?.has(clause.field) === true,
  );
  if (active.length === 0) return EMPTY_FILTERS;
  return active.length === input.filters.length ? input.filters : active;
}

function ReactLegendFilters(props: {
  readonly entries: readonly FilterableLegendEntry[];
  readonly hasActiveFilters: boolean;
  readonly themeStyle: CSSProperties | undefined;
  readonly setPointerType: (type: string | null) => void;
  readonly onToggle: (target: FilterableLegendEntry, event: MouseEvent<HTMLInputElement>) => void;
  readonly onReset: (event: MouseEvent<HTMLButtonElement>) => void;
}): ReactNode {
  ensureReactPlotChrome();
  const fieldsetRef = useRef<HTMLFieldSetElement | null>(null);
  if (props.entries.length === 0) return null;
  return (
    <fieldset ref={fieldsetRef} className="gg-legend-filters" style={props.themeStyle}>
      <legend>Filter legend</legend>
      {props.entries.map((target) => {
        const key = `${target.legend.scale}:${target.field}:${legendValueToken(target.entry.value)}`;
        return (
          <label key={key}>
            <input
              type="checkbox"
              checked={target.visible}
              aria-label={`Show ${target.entry.fullLabel ?? target.entry.label}`}
              onChange={() => {}}
              onPointerDown={(event) => {
                props.setPointerType(event.pointerType);
              }}
              onPointerCancel={() => {
                props.setPointerType(null);
              }}
              onClick={(event) => {
                props.onToggle(target, event);
              }}
            />
            <span>{target.entry.label}</span>
          </label>
        );
      })}
      {props.hasActiveFilters && (
        <button
          type="button"
          aria-label="Reset legend filters"
          onPointerDown={(event) => {
            props.setPointerType(event.pointerType);
          }}
          onPointerCancel={() => {
            props.setPointerType(null);
          }}
          onClick={(event) => {
            const returnTarget = fieldsetRef.current?.querySelector<HTMLElement>("input");
            props.onReset(event);
            queueMicrotask(() => {
              returnTarget?.focus();
            });
          }}
        >
          Reset
        </button>
      )}
    </fieldset>
  );
}

export function usePlotLegendFilters(input: {
  model: RenderModel | null;
  effectiveSpec: PortableSpec | null;
  capability: ResolvedLegendCapabilities["filter"];
  props: GGPlotProps;
  filters: readonly LegendFilterClause[];
  setFilters: (filters: readonly LegendFilterClause[]) => void;
  deferred: boolean;
  announce: (message: string) => void;
}) {
  const { model, effectiveSpec, capability, props, filters, setFilters, deferred, announce } =
    input;
  const callbacks = useRef(props);
  callbacks.current = props;
  const pointerTypeRef = useRef<string | null>(null);
  const appliedModeRef = useRef<"exclude" | "include" | null>(null);
  const fingerprintsRef = useRef<ReadonlyMap<string, string>>(new Map());

  const rawOptions = resolveLegendFilterOptions(capability.configInput);
  const optionMode = rawOptions?.mode ?? null;
  const optionMultiple = rawOptions?.multiple ?? null;
  const filterOptions = useMemo(
    () => (optionMode === null ? null : { mode: optionMode, multiple: optionMultiple ?? true }),
    [optionMode, optionMultiple],
  );
  const filterEnabled = filterOptions !== null;

  const bindings = useMemo(() => activeLegendFilterBindings(effectiveSpec), [effectiveSpec]);
  const filterableEntries = useMemo(
    () =>
      filterEntriesByChannels(
        computeFilterableLegendEntries(model, filterOptions, filters),
        capability.channels,
      ),
    [model, filterOptions, filters, capability.channels],
  );

  const emit = (event: LegendFilterEvent) => {
    callbacks.current.onlegendfilter?.(event);
    callbacks.current.oninteraction?.(event);
  };

  useEffect(() => {
    if (deferred || effectiveSpec === null) return;
    const result = reconcileLegendFilterCapabilityAndMode(
      filters,
      appliedModeRef.current,
      filterOptions,
      bindings,
    );
    appliedModeRef.current = result.appliedMode;
    if (result.events.length === 0) return;
    setFilters(result.clauses.length === 0 ? EMPTY_FILTERS : result.clauses);
    for (const event of result.events) emit(event);
    if (result.announcement !== null) announce(result.announcement);
  }, [deferred, effectiveSpec, filters, filterOptions, bindings]);

  useEffect(() => {
    if (deferred || model === null) return;
    const result = reconcileLegendFilterCatalogs(
      filters,
      filterEnabled,
      bindings,
      filterableEntries,
      fingerprintsRef.current,
    );
    fingerprintsRef.current = result.fingerprints;
    if (result.events.length === 0) return;
    setFilters(result.clauses.length === 0 ? EMPTY_FILTERS : result.clauses);
    for (const event of result.events) emit(event);
    if (result.announcement !== null) announce(result.announcement);
  }, [deferred, model, filterEnabled, bindings, filterableEntries, filters]);

  const onToggle = (target: FilterableLegendEntry, event: MouseEvent<HTMLInputElement>) => {
    if (filterOptions === null) return;
    const source = legendFilterSource(event.nativeEvent.detail, pointerTypeRef.current);
    const result = resolveLegendFilterToggle(filterOptions, filters, target, source);
    if (result === null) return;
    pointerTypeRef.current = null;
    setFilters(result.clauses.length === 0 ? EMPTY_FILTERS : result.clauses);
    emit(result.event);
    announce(result.announcement);
  };

  const onReset = (event: MouseEvent<HTMLButtonElement>) => {
    const source = legendFilterSource(event.nativeEvent.detail, pointerTypeRef.current);
    const result = resolveLegendFilterReset(filters, source);
    if (result === null) return;
    pointerTypeRef.current = null;
    setFilters(EMPTY_FILTERS);
    emit(result.event);
  };

  const themeStyle = useMemo(
    () => (model === null ? undefined : (themeTokensToCssVars(model.scene.theme) as CSSProperties)),
    [model],
  );

  return {
    filterEnabled,
    controls: (
      <ReactLegendFilters
        entries={filterableEntries}
        hasActiveFilters={filters.length > 0}
        themeStyle={themeStyle}
        setPointerType={(type) => {
          pointerTypeRef.current = type;
        }}
        onToggle={onToggle}
        onReset={onReset}
      />
    ),
  };
}
