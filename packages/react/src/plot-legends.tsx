import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  resolveLegendCapabilities,
  type ResolvedLegendCapabilities,
} from "@ggts-sh/compose/internal";
import type { CellValue, RenderModel } from "@ggts-sh/core";
import {
  legendFocusDiscreteOnlyDiagnostics,
  sameOrderedPropertyKeys,
  type InteractiveLegendEntry,
  type InteractionDiagnostic,
  type LegendEntryIdentity,
  type LegendFilterClause,
  type LegendFocusEvent,
  type PlotInspectionChange,
  type PlotInteractionScope,
} from "@ggts-sh/core/interaction";
import type { activeLegendFilterBindings } from "@ggts-sh/core/interaction";
import type { PortableSpec } from "@ggts-sh/spec";

import { usePlotLegendFilters } from "./plot-legend-filters.js";
import { usePlotLegendFocus } from "./plot-legend-focus.js";
import type { GGPlotProps } from "./plot-props.js";
import type { LayerRegistry } from "./registry.js";
import { captureRenderError } from "./render-error.js";

const EMPTY_LEGEND_CAPABILITIES: ResolvedLegendCapabilities = {
  focus: { requested: false, configInput: false, channels: new Set() },
  filter: { requested: false, configInput: false, channels: new Set() },
};

export function legendFocusAnnouncement(event: LegendFocusEvent): string {
  if (event.phase === "change") {
    const verb = event.state === "committed" ? "focused" : "previewed";
    const count = event.keys.length;
    return `${event.label} ${verb}, ${String(count)} ${count === 1 ? "datum" : "data"}.`;
  }
  return "Legend focus cleared.";
}

export function useStableKeys(keys: readonly PropertyKey[]): readonly PropertyKey[] {
  const token = useRef(keys);
  if (token.current !== keys && !sameOrderedPropertyKeys(token.current, keys)) {
    token.current = keys;
  }
  return token.current;
}

function useLegendAnnouncer() {
  const [text, setText] = useState("");
  const mountedRef = useRef(true);
  const generationRef = useRef(0);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const announce = useCallback((message: string) => {
    generationRef.current += 1;
    const gen = generationRef.current;
    setText("");
    queueMicrotask(() => {
      if (mountedRef.current && generationRef.current === gen) setText(message);
    });
  }, []);
  const clear = useCallback(() => {
    generationRef.current += 1;
    setText("");
  }, []);
  return { text, announce, clear };
}

export function useLegendCapabilities(
  registry: LayerRegistry,
  layerRevision: number,
  props: Pick<GGPlotProps, "legendFocus" | "legendFilter">,
  deferErrors: boolean,
) {
  const focusProp = props.legendFocus;
  const focusPropKey =
    focusProp === true
      ? "1"
      : focusProp !== null && typeof focusProp === "object"
        ? `o:${String(focusProp.preview ?? true)}`
        : "0";
  const filterProp = props.legendFilter;
  const filterPropEnabled = filterProp !== undefined && filterProp !== null && filterProp !== false;
  const filterPropMode =
    filterProp !== null && typeof filterProp === "object" ? filterProp.mode : undefined;
  const filterPropMultiple =
    filterProp !== null && typeof filterProp === "object" ? filterProp.multiple : undefined;
  return useMemo(
    () =>
      captureRenderError(
        () =>
          resolveLegendCapabilities({
            focusProp: props.legendFocus,
            filterProp: props.legendFilter,
            layers: registry.layers,
          }),
        EMPTY_LEGEND_CAPABILITIES,
        deferErrors,
      ),
    [
      registry,
      layerRevision,
      focusPropKey,
      filterPropEnabled,
      filterPropMode,
      filterPropMultiple,
      deferErrors,
    ],
  );
}

function collectLegendDiagnostics(
  model: RenderModel | null,
  capability: ResolvedLegendCapabilities,
): InteractionDiagnostic[] {
  if (model === null) return [];
  const focusEnabled = capability.focus.configInput !== false;
  const filterEnabled = capability.filter.configInput !== false;
  if (!focusEnabled && !filterEnabled) return [];
  const diagnostics = [
    ...(focusEnabled
      ? legendFocusDiscreteOnlyDiagnostics(true, model.scene.legends, capability.focus.channels)
      : []),
    ...(filterEnabled
      ? legendFocusDiscreteOnlyDiagnostics(true, model.scene.legends, capability.filter.channels)
      : []),
  ];
  const seen = new Set<string>();
  return diagnostics.filter((diagnostic) => {
    const actual = "actual" in diagnostic ? diagnostic.actual : null;
    const key = `${diagnostic.code}:${JSON.stringify(actual ?? null)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export type PlotLegendsState = {
  readonly diagnostics: readonly InteractionDiagnostic[];
  readonly emphasis: readonly PropertyKey[];
  readonly focusEnabled: boolean;
  readonly filterEnabled: boolean;
  readonly announcement: string;
  readonly focusEntries: readonly InteractiveLegendEntry[];
  readonly previewIdentity: LegendEntryIdentity | null;
  readonly pressedIdentity: LegendEntryIdentity | null;
  readonly rovingIndex: number;
  readonly onPreviewIndex: (index: number) => void;
  readonly onPreviewClear: () => void;
  readonly onPointerDown: (event: { readonly pointerType: string }, index: number) => void;
  readonly onPointerUp: (event: { readonly pointerType: string }, index: number) => void;
  readonly onPointerCancel: () => void;
  readonly onFocus: (index: number) => void;
  readonly onBlur: (event: { readonly relatedTarget: EventTarget | null }) => void;
  readonly onClick: (event: { readonly detail: number }, index: number) => void;
  readonly onKeyDown: (
    event: { readonly key: string; readonly preventDefault: () => void },
    index: number,
  ) => void;
  readonly onClearPointerDown: (pointerType: string) => void;
  readonly onClearPointerCancel: () => void;
  readonly onClearClick: (event: { readonly detail: number }) => void;
  readonly controls: ReactNode;
};

function sameDiagnostics(
  left: readonly InteractionDiagnostic[],
  right: readonly InteractionDiagnostic[],
): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  return left.every((item, index) => {
    const other = right[index]!;
    if (item.code !== other.code) return false;
    const leftActual = "actual" in item ? item.actual : null;
    const rightActual = "actual" in other ? other.actual : null;
    return JSON.stringify(leftActual ?? null) === JSON.stringify(rightActual ?? null);
  });
}

export function usePlotLegends(input: {
  model: RenderModel | null;
  marksEpoch: object | null;
  prepared: unknown;
  effectiveSpec: PortableSpec | null;
  bindings: ReturnType<typeof activeLegendFilterBindings> | null;
  capability: ResolvedLegendCapabilities;
  root: RefObject<HTMLDivElement | null>;
  props: GGPlotProps;
  scope: PlotInteractionScope;
  keyForRow: (index: number) => PropertyKey | null;
  filters: readonly LegendFilterClause[];
  setFilters: (filters: readonly LegendFilterClause[]) => void;
  inspection: PlotInspectionChange<Record<string, CellValue>, PropertyKey> | null;
  selected: readonly PropertyKey[];
  deferred: boolean;
  isStale: () => boolean;
}): PlotLegendsState {
  const announcer = useLegendAnnouncer();
  const prevInspect = useRef(input.inspection);
  const prevSelect = useRef(input.selected);
  useEffect(() => {
    if (prevInspect.current === input.inspection && prevSelect.current === input.selected) return;
    prevInspect.current = input.inspection;
    prevSelect.current = input.selected;
    announcer.clear();
  }, [input.inspection, input.selected, announcer.clear]);
  const focus = usePlotLegendFocus({
    model: input.model,
    marksEpoch: input.marksEpoch,
    root: input.root,
    capability: input.capability.focus,
    props: input.props,
    scope: input.scope,
    keyForRow: input.keyForRow,
    inspection: input.inspection,
    deferred: input.deferred,
    announce: announcer.announce,
  });
  const filter = usePlotLegendFilters({
    model: input.model,
    effectiveSpec: input.effectiveSpec,
    bindings: input.bindings,
    capability: input.capability.filter,
    props: input.props,
    filters: input.filters,
    setFilters: input.setFilters,
    deferred: input.deferred,
    isStale: input.isStale,
    announce: announcer.announce,
  });
  // A new size does not report again; a guide look change can swap legends.
  const rawDiagnostics = useMemo(
    () => collectLegendDiagnostics(input.model, input.capability),
    [input.prepared, input.capability, input.model?.scene.legends],
  );
  const diagnosticsRef = useRef(rawDiagnostics);
  if (!sameDiagnostics(diagnosticsRef.current, rawDiagnostics)) {
    diagnosticsRef.current = rawDiagnostics;
  }
  const diagnostics = diagnosticsRef.current;
  return {
    diagnostics,
    emphasis: focus.emphasis,
    focusEnabled: focus.focusEnabled,
    filterEnabled: filter.filterEnabled,
    announcement: announcer.text,
    focusEntries: focus.focusEntries,
    previewIdentity: focus.previewIdentity,
    pressedIdentity: focus.pressedIdentity,
    rovingIndex: focus.rovingIndex,
    onPreviewIndex: focus.onPreviewIndex,
    onPreviewClear: focus.onPreviewClear,
    onPointerDown: focus.onPointerDown,
    onPointerUp: focus.onPointerUp,
    onPointerCancel: focus.onPointerCancel,
    onFocus: focus.onFocus,
    onBlur: focus.onBlur,
    onClick: focus.onClick,
    onKeyDown: focus.onKeyDown,
    onClearPointerDown: focus.onClearPointerDown,
    onClearPointerCancel: focus.onClearPointerCancel,
    onClearClick: focus.onClearClick,
    controls: filter.controls,
  };
}
