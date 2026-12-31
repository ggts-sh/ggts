/**
 * Reactive PlotRuntimeDeps for unit tests. Plain `let` bindings are invisible
 * to `$derived` inside createPlotRuntime; host state must be `$state` so
 * setter writes invalidate the model derived.
 */
import { splitPlotLook } from "@ggts-sh/compose/internal";
import type { RenderModel } from "@ggts-sh/core";
import type { PortableSpec } from "@ggts-sh/spec";

import type { LegendFilterClause } from "@ggts-sh/core/interaction";
import type { PlotRuntimeDeps } from "../../src/lib/runtime/runtime.svelte.js";
import type { ContinuousZoomDomains } from "../../src/lib/scene/geometry.js";

export type ReactiveRuntimeDeps = PlotRuntimeDeps & {
  setWidth(v: number | "container" | undefined): void;
  setHeight(v: number | undefined): void;
  setAssembled(v: PortableSpec | null): void;
  setZoomDomains(v: ContinuousZoomDomains | null): void;
  setFilters(v: readonly LegendFilterClause[]): void;
  setRoot(v: HTMLDivElement | null): void;
  setOnrender(v: ((model: RenderModel, spec: PortableSpec) => void) | undefined): void;
  setResetZoom(fn: () => void): void;
};

export function createReactiveRuntimeDeps(initial: {
  width?: number | "container" | undefined;
  height?: number | undefined;
  assembled: PortableSpec | null;
}): ReactiveRuntimeDeps {
  let width = $state<number | "container" | undefined>(initial.width ?? 480);
  let height = $state<number | undefined>(initial.height ?? 320);
  let assembled = $state<PortableSpec | null>(initial.assembled);
  let zoomDomains = $state<ContinuousZoomDomains | null>(null);
  let filters = $state.raw<readonly LegendFilterClause[]>([]);
  let root = $state<HTMLDivElement | null>(null);
  let onrender = $state<((model: RenderModel, spec: PortableSpec) => void) | undefined>();
  let resetZoom = $state<() => void>(() => {});

  return {
    widthProp: () => width,
    heightProp: () => height,
    assembled: () => assembled,
    split: () => (assembled === null ? null : splitPlotLook(assembled, null)),
    effectiveZoomDomains: () => zoomDomains,
    effectiveLegendFilters: () => filters,
    root: () => root,
    resetZoom: () => {
      resetZoom();
    },
    onrender: () => onrender,
    setWidth: (v) => {
      width = v;
    },
    setHeight: (v) => {
      height = v;
    },
    setAssembled: (v) => {
      assembled = v;
    },
    setZoomDomains: (v) => {
      zoomDomains = v;
    },
    setFilters: (v) => {
      filters = v;
    },
    setRoot: (v) => {
      root = v;
    },
    setOnrender: (v) => {
      onrender = v;
    },
    setResetZoom: (fn) => {
      resetZoom = fn;
    },
  };
}
