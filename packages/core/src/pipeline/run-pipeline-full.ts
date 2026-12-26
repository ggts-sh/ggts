/**
 * runPipeline that injects the full named-theme catalog.
 * Does not import the slim table (that would keep the catalog-free table
 * on the GGPlot / @ggts-sh/core graph).
 */
import type { PortableSpec, SpecInput } from "@ggts-sh/spec";

import { EDITION_DEFAULTS } from "../editions.js";
import { perfNow, perfStage } from "../perf.js";
import type { ScaleState } from "../scales/state.js";

import { buildRenderModelScaleState } from "./assemble-render-model-scales.js";
import { drawnDomains, finalize } from "./finalize.js";
import { preparePipelineRun, runAtSize, type PreparedRun } from "./prepare-run.js";
import type { PlotLook, PlotSize, RenderModel, RunOptions, UnsizedRunOptions } from "./types.js";

function prepare(spec: SpecInput | PortableSpec, options: UnsizedRunOptions): PreparedRun {
  return preparePipelineRun(spec, { ...options, editions: options.editions ?? EDITION_DEFAULTS });
}

type PlotAtSize = (size: PlotSize, look?: PlotLook) => RenderModel;

/**
 * Bind the data, compute the stats, and train the scales one time for all plot sizes and looks.
 *
 * The result builds the chart at one size, as `runPipeline` does. A `look` replaces the
 * theme, labels, and guides of `spec`.
 */
export function preparePipeline(
  spec: SpecInput | PortableSpec,
  options: UnsizedRunOptions,
): PlotAtSize {
  const run = prepare(spec, options);
  return (size, look) => finalize(runAtSize(run, size, look));
}

export function runPipeline(spec: SpecInput | PortableSpec, options: RunOptions): RenderModel {
  const pipelineStart = perfNow();
  const model = preparePipeline(spec, options)(options);
  perfStage("ggts:pipeline", pipelineStart);
  return model;
}

type ZoomOptions = Required<Pick<RunOptions, "prevScales" | "baselineDomains">>;
type CommittedScales = Record<string, ScaleState> | undefined;

/** The scale state that a run gives to the next run. */
function trainedState(run: PreparedRun): Record<string, ScaleState> {
  const { colorResolution, fillResolution, styleResolutions } = run.trained;
  return buildRenderModelScaleState(
    colorResolution.state,
    fillResolution.state,
    Object.fromEntries(
      Object.entries(styleResolutions).map(([aesthetic, { state }]) => [aesthetic, state]),
    ),
  );
}

/** The options for one zoomed run, from the run of the unzoomed plot. */
function zoomOptionsOf(
  run: PreparedRun,
  prevScales: CommittedScales,
): (committed: CommittedScales) => ZoomOptions {
  const baselineDomains = drawnDomains(run).effectiveDomains;
  const trained = trainedState(run);
  return (committed) => ({
    baselineDomains,
    // A later committed state holds `trained` and the values that a zoom step added. It has
    // no entry for a scale without visible values, and that scale must keep its colors.
    prevScales: committed === prevScales ? trained : { ...trained, ...committed },
  });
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
): (committed: CommittedScales) => ZoomOptions {
  return zoomOptionsOf(prepare(spec, options), options.prevScales);
}

/** A run gives these warnings one time, because its scale state remembers them. */
const ONE_TIME_WARNING = /(?:palette-exhausted|fingerprint-mismatch|version-mismatch)$/u;

/**
 * Prepare an unzoomed plot and all zooms into it. A zoom needs the domains of the unzoomed
 * plot, and a zoom reset shows this plot again, so both use the same run.
 *
 * The result takes the zoomed spec (`null` without a zoom) and the committed scale state. It
 * gives what `preparePipeline` gives.
 */
export function prepareZoomPipeline(
  spec: PortableSpec,
  options: Pick<UnsizedRunOptions, "prevScales" | "rowFilters">,
): (zoomed: PortableSpec | null, committed?: Record<string, ScaleState>) => PlotAtSize {
  const run = prepare(spec, options);
  const unzoomed: PlotAtSize = (size, look) => finalize(runAtSize(run, size, look));
  let zoomOptions: ReturnType<typeof zoomOptionsOf> | undefined;
  /** Tells whether a new run from this state would repeat `run`. */
  const repeats = (committed: CommittedScales) =>
    committed === options.prevScales ||
    (JSON.stringify(committed) === JSON.stringify(trainedState(run)) &&
      !run.warnings.some(({ code }) => ONE_TIME_WARNING.test(code)));
  return (zoomed, committed) => {
    if (zoomed !== null) {
      zoomOptions ??= zoomOptionsOf(run, options.prevScales);
      return preparePipeline(zoomed, { ...options, ...zoomOptions(committed) });
    }
    if (repeats(committed)) return unzoomed;
    return preparePipeline(spec, { ...options, ...(committed && { prevScales: committed }) });
  };
}
