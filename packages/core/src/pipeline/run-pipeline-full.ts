/**
 * runPipeline that injects the full named-theme catalog.
 * Does not import the slim table (that would keep the catalog-free table
 * on the GGPlot / @ggts-sh/core graph).
 */
import type { PortableSpec, SpecInput } from "@ggts-sh/spec";

import { EDITION_DEFAULTS } from "../editions.js";
import { perfMark, perfMeasure } from "../perf.js";
import type { ScaleState } from "../scales/state.js";

import { buildRenderModelScaleState } from "./assemble-render-model-scales.js";
import { drawnDomains, finalize } from "./finalize.js";
import { preparePipelineRun, runAtSize, type PreparedRun } from "./prepare-run.js";
import type { PlotSize, RenderModel, RunOptions, UnsizedRunOptions } from "./types.js";

function prepare(spec: SpecInput | PortableSpec, options: UnsizedRunOptions): PreparedRun {
  return preparePipelineRun(spec, { ...options, editions: options.editions ?? EDITION_DEFAULTS });
}

/**
 * Bind the data, compute the stats, and train the scales one time for all plot sizes.
 *
 * The result builds the chart at one size, as `runPipeline` does.
 */
export function preparePipeline(
  spec: SpecInput | PortableSpec,
  options: UnsizedRunOptions,
): (size: PlotSize) => RenderModel {
  const run = prepare(spec, options);
  return (size) => finalize(runAtSize(run, size));
}

export function runPipeline(spec: SpecInput | PortableSpec, options: RunOptions): RenderModel {
  perfMark("ggts:pipeline:start");
  const model = preparePipeline(spec, options)(options);
  perfMark("ggts:pipeline:end");
  perfMeasure("ggts:pipeline", "ggts:pipeline:start", "ggts:pipeline:end");
  return model;
}

/**
 * Train the unzoomed plot one time for all zoom steps. Scale limits remove rows before the
 * stats, so only this run knows the domains that a zoom reset needs.
 *
 * The result takes the committed scale state and gives the options for one zoomed run.
 */
export function trainZoomBaseline(
  spec: PortableSpec,
  options: Pick<UnsizedRunOptions, "prevScales" | "rowFilters">,
): (
  committed: Record<string, ScaleState> | undefined,
) => Required<Pick<RunOptions, "prevScales" | "baselineDomains">> {
  const run = prepare(spec, options);
  const baselineDomains = drawnDomains(run).effectiveDomains;
  const { colorResolution, fillResolution, styleResolutions } = run.trained;
  const trained = buildRenderModelScaleState(
    colorResolution.state,
    fillResolution.state,
    Object.fromEntries(
      Object.entries(styleResolutions).map(([aesthetic, { state }]) => [aesthetic, state]),
    ),
  );
  return (committed) => ({
    baselineDomains,
    // A later committed state holds `trained` and the values that a zoom step added. It has
    // no entry for a scale without visible values, and that scale must keep its colors.
    prevScales: committed === options.prevScales ? trained : { ...trained, ...committed },
  });
}
