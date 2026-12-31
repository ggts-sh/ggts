import { useMemo, useRef, useState } from "react";
import { planStrata } from "@ggts-sh/core/internal";
import type { SplitPlot } from "@ggts-sh/compose/internal";
import {
  prepareZoomPipeline,
  type RenderModel,
  type RuntimeRowFilterClause,
  type ScaleState,
} from "@ggts-sh/core";
import type { PortableSpec } from "@ggts-sh/spec";

import { useHostLayoutEffect } from "./host-effect.js";
import { captureRenderError } from "./render-error.js";

/** The pipeline is memoized by chart inputs, never by transient UI state. */
export function usePlotModel(input: {
  /** True when a child commit replaced this render's layers; its scales are never kept. */
  stale: () => boolean;
  deferErrors: boolean;
  /** The plot without a zoom and without its look. */
  plot: PortableSpec | null;
  /** The plot with the active zoom, or null. */
  zoomedPlot: PortableSpec | null;
  look: SplitPlot["look"] | undefined;
  width: number;
  height: number;
  rowFilters: readonly RuntimeRowFilterClause[];
}) {
  const scales = useRef<Record<string, ScaleState> | null>(null);
  const [epoch, setEpoch] = useState(0);
  // Each zoom step and the zoom reset need the run of the unzoomed plot, so it stays.
  const unzoomed = useMemo(() => {
    const { plot } = input;
    if (plot === null) return { ok: true as const, value: null, error: null };
    return captureRenderError(
      () =>
        prepareZoomPipeline(plot, {
          ...(scales.current !== null && { prevScales: scales.current }),
          ...(input.rowFilters.length > 0 && { rowFilters: input.rowFilters }),
        }),
      null,
      input.deferErrors,
    );
  }, [input.plot, input.rowFilters, input.deferErrors, epoch]);
  // A new size or look keeps the prepared run and repeats only the layout and the geometry.
  const prepared = useMemo(() => {
    const run = unzoomed.value;
    if (run === null) return { ...unzoomed, value: null };
    return captureRenderError(
      () => run(input.zoomedPlot, scales.current ?? undefined),
      null,
      input.deferErrors,
    );
  }, [unzoomed, input.zoomedPlot, input.deferErrors]);
  const computed = useMemo(() => {
    const atSize = prepared.value;
    if (atSize === null) return { ...prepared, value: null };
    return captureRenderError<RenderModel | null>(
      () => atSize({ width: input.width, height: input.height }, input.look),
      null,
      input.deferErrors,
    );
  }, [prepared, input.width, input.height, input.look, input.deferErrors]);
  const model = computed.value;
  const error = computed.error;
  const strata = useMemo(
    () => (model === null ? [] : planStrata(model.scene, model.layerBackends)),
    [model],
  );
  const pendingDisposal = useRef(new Set<RenderModel>());
  useHostLayoutEffect(() => {
    if (model === null) return () => {};
    pendingDisposal.current.delete(model);
    if (!input.stale()) scales.current = model.scales.state;
    return () => {
      const pending = pendingDisposal.current;
      pending.add(model);
      // StrictMode replays effect setup without remounting the memoized model.
      // The second setup cancels disposal; a replaced/unmounted model is released.
      queueMicrotask(() => {
        if (pending.delete(model)) model.dispose();
      });
    };
  }, [model]);
  return {
    model,
    /** The same object for all sizes and looks of one chart. */
    prepared: prepared.value as object | null,
    strata,
    error,
    resetScales() {
      scales.current = null;
      setEpoch((value) => value + 1);
    },
  };
}
