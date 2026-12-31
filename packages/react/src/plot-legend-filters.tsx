import {
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  filterEntriesByChannels,
  type ResolvedLegendCapabilities,
} from "@ggts-sh/compose/internal";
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
  type LegendFilterBindings,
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
  readonly bindings: LegendFilterBindings | null;
}): readonly LegendFilterClause[] {
  if (input.filters.length === 0) return EMPTY_FILTERS;
  if (input.capability.configInput === false) return EMPTY_FILTERS;
  if (input.bindings === null) return input.filters;
  const active = input.filters.filter(
    (clause) => input.bindings!.get(clause.scale)?.has(clause.field) === true,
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
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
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
              if (mountedRef.current) returnTarget?.focus();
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
  bindings: LegendFilterBindings | null;
  capability: ResolvedLegendCapabilities["filter"];
  props: GGPlotProps;
  filters: readonly LegendFilterClause[];
  setFilters: (filters: readonly LegendFilterClause[]) => void;
  deferred: boolean;
  isStale: () => boolean;
  announce: (message: string) => void;
}) {
  const { model, effectiveSpec, capability, props, filters, setFilters, deferred, announce } =
    input;
  const bindings = useMemo(
    () => input.bindings ?? activeLegendFilterBindings(null),
    [input.bindings],
  );
  const callbacks = useRef(props);
  callbacks.current = props;
  const filtersRef = useRef(filters);
  filtersRef.current = filters;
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

  const writeFilters = (next: readonly LegendFilterClause[]) => {
    const normalized = next.length === 0 ? EMPTY_FILTERS : next;
    filtersRef.current = normalized;
    setFilters(normalized);
  };

  useEffect(() => {
    if (deferred || input.isStale()) return;
    let current = filtersRef.current;
    if (effectiveSpec !== null) {
      const modeResult = reconcileLegendFilterCapabilityAndMode(
        current,
        appliedModeRef.current,
        filterOptions,
        bindings,
      );
      appliedModeRef.current = modeResult.appliedMode;
      if (modeResult.events.length > 0) {
        current = modeResult.clauses;
        writeFilters(current);
        for (const event of modeResult.events) emit(event);
        if (modeResult.announcement !== null) announce(modeResult.announcement);
      }
    }
    if (model === null) return;
    const catalogResult = reconcileLegendFilterCatalogs(
      current,
      filterEnabled,
      bindings,
      filterableEntries,
      fingerprintsRef.current,
    );
    fingerprintsRef.current = catalogResult.fingerprints;
    if (catalogResult.events.length === 0) return;
    writeFilters(catalogResult.clauses);
    for (const event of catalogResult.events) emit(event);
    if (catalogResult.announcement !== null) announce(catalogResult.announcement);
  }, [
    deferred,
    effectiveSpec,
    model,
    filterOptions,
    filterEnabled,
    bindings,
    filterableEntries,
    filters,
  ]);

  const onToggle = (target: FilterableLegendEntry, event: MouseEvent<HTMLInputElement>) => {
    if (filterOptions === null) return;
    const source = legendFilterSource(event.nativeEvent.detail, pointerTypeRef.current);
    const result = resolveLegendFilterToggle(filterOptions, filtersRef.current, target, source);
    if (result === null) return;
    pointerTypeRef.current = null;
    writeFilters(result.clauses);
    emit(result.event);
    announce(result.announcement);
  };

  const onReset = (event: MouseEvent<HTMLButtonElement>) => {
    const source = legendFilterSource(event.nativeEvent.detail, pointerTypeRef.current);
    const result = resolveLegendFilterReset(filtersRef.current, source);
    if (result === null) return;
    pointerTypeRef.current = null;
    writeFilters(EMPTY_FILTERS);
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
