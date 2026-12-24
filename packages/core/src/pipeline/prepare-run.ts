import type { PortableSpec, SpecInput } from "@ggts-sh/spec";

import {
  needsUncensoredBaselinePass,
  trainUncensoredBaselineDomains,
} from "./baseline-uncensored.js";
import type { EditionDefaults } from "../editions.js";
import type { PipelineRunState } from "./finalize.js";
import { preparePanels } from "./prepare-panels.js";
import { allocatePipelineRunId } from "./run-id.js";
import { setupPipelineRun } from "./setup-run.js";
import { resolvePipelineTheme } from "./setup-run-theme.js";
import { trainPipelineScales } from "./train-pipeline-scales.js";
import type { Advisory, PipelineWarning, PlotLook, PlotSize, UnsizedRunOptions } from "./types.js";
import { perfNow, perfStage } from "../perf.js";

/** The part of a run that all plot sizes share. */
export type PreparedRun = Omit<PipelineRunState, "runId" | "options"> & {
  readonly options: UnsizedRunOptions;
  readonly editionDefaults: EditionDefaults;
};

/** A look without a theme shows the default theme, not the theme of the run. */
function withLook(run: PreparedRun, look: PlotLook): Pick<PreparedRun, "normalized" | "theme"> {
  const { labs: _labs, theme: _theme, ...plot } = run.normalized;
  return {
    normalized: { ...plot, ...look },
    theme: resolvePipelineTheme(look.theme, run.editionDefaults),
  };
}

/** One run of the shared part: layout adds its own messages to the lists. */
export function runAtSize(
  run: PreparedRun,
  { width, height }: PlotSize,
  look?: PlotLook,
): PipelineRunState {
  return {
    ...run,
    ...(look !== undefined && withLook(run, look)),
    runId: allocatePipelineRunId(),
    options: { ...run.options, width, height },
    warnings: [...run.warnings],
    advisories: [...run.advisories],
  };
}

/** Setup, bind, and train the shared run state consumed by either finalizer. */
export function preparePipelineRun(
  spec: SpecInput | PortableSpec,
  options: UnsizedRunOptions,
): PreparedRun {
  const warnings: PipelineWarning[] = [];
  const advisories: Advisory[] = [];

  const { normalized, editionDefaults, theme, flip } = setupPipelineRun(
    spec,
    options.editions,
    warnings,
  );

  let runOptions = options;
  if (needsUncensoredBaselinePass(options, normalized.scales)) {
    const baselineStart = perfNow();
    const baselineDomains = trainUncensoredBaselineDomains({
      normalized,
      options,
      editionDefaults,
    });
    runOptions = { ...options, baselineDomains };
    perfStage("ggts:baseline", baselineStart);
  }

  const bindStart = perfNow();
  const prepared = preparePanels(normalized, runOptions, warnings, advisories);
  perfStage("ggts:bind", bindStart);

  const scalesStart = perfNow();
  const trained = trainPipelineScales({
    normalized,
    options: runOptions,
    table: prepared.table,
    sourceTable: prepared.sourceTable,
    bindings: prepared.bindings,
    facetPanels: prepared.facetPanels,
    panelFrames: prepared.panelFrames,
    freeX: prepared.freeX,
    freeY: prepared.freeY,
    xConversion: prepared.xConversion,
    yConversion: prepared.yConversion,
    editionDefaults,
    warnings,
    advisories,
  });
  perfStage("ggts:scales", scalesStart);

  return {
    normalized,
    options: runOptions,
    editionDefaults,
    theme,
    flip,
    prepared,
    trained,
    warnings,
    advisories,
  };
}
