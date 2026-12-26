/**
 * runPipeline that injects the full named-theme catalog.
 * Does not import the slim table (that would keep the catalog-free table
 * on the GGPlot / @ggts-sh/core graph).
 */
import type { PortableSpec, SpecInput } from "@ggts-sh/spec";

import { EDITION_DEFAULTS } from "../editions.js";
import { perfNow, perfStage } from "../perf.js";
import { scaleStatesEqual, type ScaleState } from "../scales/state.js";

import { buildRenderModelScaleState } from "./assemble-render-model-scales.js";
import { drawnDomains, finalize } from "./finalize.js";
import { preparePipelineRun, runAtSize, type PreparedRun } from "./prepare-run.js";
import type {
  PlotLook,
  PlotSizeOptions,
  RenderModel,
  RunOptions,
  UnsizedRunOptions,
} from "./types.js";

function prepare(spec: SpecInput | PortableSpec, options: UnsizedRunOptions): PreparedRun {
  return preparePipelineRun(spec, { ...options, editions: options.editions ?? EDITION_DEFAULTS });
}

type PlotAtSize = (size: PlotSizeOptions, look?: PlotLook) => RenderModel;

type ZoomPipelineOptions = Omit<UnsizedRunOptions, "baselineDomains" | "baselineScales">;

function toPlotAtSize(run: PreparedRun): PlotAtSize {
  return (size, look) => finalize(runAtSize(run, size, look));
}

/**
 * Bind the data, compute the stats, and train the scales one time for all plot sizes and looks.
 *
 * The returned function builds the chart at one size (with optional per-call `measureText` and
 * `canvasThreshold` overrides), as `runPipeline` does. A `look` replaces the theme, labels, and
 * guides of `spec`.
 */
export function preparePipeline(
  spec: SpecInput | PortableSpec,
  options: UnsizedRunOptions,
): PlotAtSize {
  return toPlotAtSize(prepare(spec, options));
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
  trained: Record<string, ScaleState>,
): (committed: CommittedScales) => ZoomOptions {
  const baselineDomains = drawnDomains(run).effectiveDomains;
  return (committed) => ({
    baselineDomains,
    // A later committed state holds `trained` and the values that a zoom step added. It has
    // no entry for a scale without visible values, and that scale must keep its colors.
    prevScales: committed === prevScales ? trained : { ...trained, ...committed },
  });
}

/**
 * Prepare an unzoomed plot and all zooms into it. A zoom needs the domains of the unzoomed
 * plot, and a zoom reset shows this plot again, so both use the same run.
 *
 * The result takes the zoomed spec (`null` without a zoom) and the committed scale state, and
 * returns the same size function as `preparePipeline` (including optional per-call `measureText`
 * and `canvasThreshold` overrides).
 */
export function prepareZoomPipeline(
  spec: SpecInput | PortableSpec,
  options: ZoomPipelineOptions,
): (zoomed: SpecInput | PortableSpec | null, committed?: Record<string, ScaleState>) => PlotAtSize {
  const run = prepare(spec, options);
  const initialState = trainedState(run);
  const unzoomed = toPlotAtSize(run);
  let zoomOptions: ReturnType<typeof zoomOptionsOf> | undefined;
  let clean: { state: Record<string, ScaleState>; atSize: PlotAtSize } | undefined;

  return (zoomed, committed) => {
    if (zoomed !== null) {
      zoomOptions ??= zoomOptionsOf(run, options.prevScales, initialState);
      return preparePipeline(zoomed, { ...options, ...zoomOptions(committed) });
    }
    if (committed === options.prevScales) return unzoomed;
    if (!run.trained.hasLatchedWarning && scaleStatesEqual(committed, initialState)) {
      return unzoomed;
    }
    if (clean !== undefined && scaleStatesEqual(committed, clean.state)) {
      return clean.atSize;
    }
    const nextRun = prepare(spec, { ...options, ...(committed && { prevScales: committed }) });
    const nextAtSize = toPlotAtSize(nextRun);
    if (!nextRun.trained.hasLatchedWarning) {
      const nextState = trainedState(nextRun);
      if (scaleStatesEqual(committed, nextState)) {
        clean = { state: nextState, atSize: nextAtSize };
      }
    }
    return nextAtSize;
  };
}
