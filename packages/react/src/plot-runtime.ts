import { useMemo, useRef, useState } from "react";
import { planStrata, runPipeline } from "@ggts-sh/core";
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
  const computed = useMemo(() => {
    const spec = input.spec;
    if (spec === null) return { ok: true as const, value: null as RenderModel | null, error: null };
    return captureRenderError<RenderModel | null>(
      () => {
        let previous = scales.current ?? undefined;
        let baselineDomains: RenderModel["domains"]["effective"] | undefined;
        if (input.baselineSpec !== null && input.baselineSpec !== spec) {
          const baseline = runPipeline(input.baselineSpec, {
            width: input.width,
            height: input.height,
            ...(previous !== undefined && { prevScales: previous }),
            ...(input.rowFilters.length > 0 && { rowFilters: input.rowFilters }),
          });
          baselineDomains = baseline.domains.effective;
          previous = baseline.scales.state;
          baseline.dispose();
        }
        return runPipeline(spec, {
          width: input.width,
          height: input.height,
          ...(previous !== undefined && { prevScales: previous }),
          ...(baselineDomains !== undefined && { baselineDomains }),
          ...(input.rowFilters.length > 0 && { rowFilters: input.rowFilters }),
        });
      },
      null,
      input.deferErrors,
    );
  }, [
    input.spec,
    input.baselineSpec,
    input.width,
    input.height,
    input.rowFilters,
    input.deferErrors,
    epoch,
  ]);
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
    strata,
    error,
    resetScales() {
      scales.current = null;
      setEpoch((value) => value + 1);
    },
  };
}
