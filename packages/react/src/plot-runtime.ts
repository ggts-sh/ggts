import { useMemo, useRef, useState } from "react";
import { planStrata, preparePipeline, trainZoomBaseline } from "@ggts-sh/core";
import type { RenderModel, RuntimeRowFilterClause, ScaleState } from "@ggts-sh/core";
import type { PortableSpec } from "@ggts-sh/spec";

import { useHostLayoutEffect } from "./host-effect.js";
import { captureRenderError } from "./render-error.js";

/** The pipeline is memoized by chart inputs, never by transient UI state. */
export function usePlotModel(input: {
  /** True when a child commit replaced this render's layers; its scales are never kept. */
  stale: () => boolean;
  deferErrors: boolean;
  spec: PortableSpec | null;
  baselineSpec: PortableSpec | null;
  width: number;
  height: number;
  rowFilters: readonly RuntimeRowFilterClause[];
}) {
  const scales = useRef<Record<string, ScaleState> | null>(null);
  const [epoch, setEpoch] = useState(0);
  const baselineSpec = input.baselineSpec === input.spec ? null : input.baselineSpec;
  const baseline = useMemo(
    () =>
      baselineSpec === null
        ? null
        : captureRenderError(
            () =>
              trainZoomBaseline(baselineSpec, {
                ...(scales.current !== null && { prevScales: scales.current }),
                ...(input.rowFilters.length > 0 && { rowFilters: input.rowFilters }),
              }),
            null,
            input.deferErrors,
          ),
    [baselineSpec, input.rowFilters, input.deferErrors, epoch],
  );
  // A new size keeps the prepared run and repeats only the layout and the geometry.
  const prepared = useMemo(() => {
    const spec = input.spec;
    if (spec === null) return { ok: true as const, value: null, error: null };
    if (baseline?.ok === false) return { ...baseline, value: null };
    return captureRenderError(
      () =>
        preparePipeline(spec, {
          ...(scales.current !== null && { prevScales: scales.current }),
          ...baseline?.value?.(scales.current ?? undefined),
          ...(input.rowFilters.length > 0 && { rowFilters: input.rowFilters }),
        }),
      null,
      input.deferErrors,
    );
  }, [input.spec, baseline, input.rowFilters, input.deferErrors, epoch]);
  const computed = useMemo(() => {
    const atSize = prepared.value;
    if (atSize === null) return { ...prepared, value: null };
    return captureRenderError<RenderModel | null>(
      () => atSize({ width: input.width, height: input.height }),
      null,
      input.deferErrors,
    );
  }, [prepared, input.width, input.height, input.deferErrors]);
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
    /** The same object for all sizes of one chart. */
    prepared: prepared.value as object | null,
    strata,
    error,
    resetScales() {
      scales.current = null;
      setEpoch((value) => value + 1);
    },
  };
}
