/**
 * runPipeline that injects the full named-theme catalog.
 * Does not import the slim table (that would keep the catalog-free table
 * on the GGPlot / @ggts-sh/core graph).
 */
import type { PortableSpec, SpecInput } from "@ggts-sh/spec";

import { EDITION_DEFAULTS } from "../editions.js";
import { perfMark, perfMeasure } from "../perf.js";
import type { ScaleState } from "../scales/state.js";

import { finalize } from "./finalize.js";
import { preparePipelineRun } from "./prepare-run.js";
import type { RenderModel, RunOptions } from "./types.js";

export function runPipeline(spec: SpecInput | PortableSpec, options: RunOptions): RenderModel {
  perfMark("ggts:pipeline:start");
  const model = finalize(
    preparePipelineRun(spec, {
      ...options,
      editions: options.editions ?? EDITION_DEFAULTS,
    }),
  );
  perfMark("ggts:pipeline:end");
  perfMeasure("ggts:pipeline", "ggts:pipeline:start", "ggts:pipeline:end");
  return model;
}

/**
 * Run the unzoomed plot one time for all zoom steps. Scale limits remove rows before the
 * stats, so only this run knows the domains that a zoom reset needs.
 *
 * The result takes the committed scale state and gives the options for one zoomed run.
 */
export function trainZoomBaseline(
  spec: PortableSpec,
  options: Pick<RunOptions, "width" | "height" | "prevScales" | "rowFilters">,
): (
  committed: Record<string, ScaleState> | undefined,
) => Required<Pick<RunOptions, "prevScales" | "baselineDomains">> {
  const model = runPipeline(spec, options);
  const baselineDomains = model.domains.effective;
  const trained = model.scales.state;
  model.dispose();
  return (committed) => ({
    baselineDomains,
    // A later committed state holds `trained` and the values that a zoom step added. It has
    // no entry for a scale without visible values, and that scale must keep its colors.
    prevScales: committed === options.prevScales ? trained : { ...trained, ...committed },
  });
}
