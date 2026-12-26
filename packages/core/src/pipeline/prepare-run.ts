import type { PortableSpec, SpecInput } from "@ggts-sh/spec";

import {
  needsUncensoredBaselinePass,
  trainUncensoredBaselineDomains,
} from "./baseline-uncensored.js";
import type { EditionDefaults } from "../editions.js";
import type { ThemeTokens } from "../theme.js";
import type { PipelineRunState } from "./finalize.js";
import { preparePanels } from "./prepare-panels.js";
import { allocatePipelineRunId } from "./run-id.js";
import { setupPipelineRun } from "./setup-run.js";
import { resolvePipelineTheme } from "./setup-run-theme.js";
import { trainPipelineScales } from "./train-pipeline-scales.js";
import type {
  Advisory,
  PipelineWarning,
  PlotLook,
  PlotSize,
  RunOptions,
  UnsizedRunOptions,
} from "./types.js";
import { perfNow, perfStage } from "../perf.js";

/** Single-entry cache for the last resolved theme spec on a prepared run. */
interface ThemeCache {
  spec: PortableSpec["theme"];
  tokens: ThemeTokens;
}

/** The part of a run that all plot sizes share. */
export type PreparedRun = Omit<PipelineRunState, "runId" | "options"> & {
  readonly options: UnsizedRunOptions;
  readonly editionDefaults: EditionDefaults;
  readonly themeCache: ThemeCache;
};

function sameThemeSpec(a: PortableSpec["theme"], b: PortableSpec["theme"]): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || a === null || typeof b !== "object" || b === null) return false;
  const keysA = Object.keys(a) as (keyof typeof a)[];
  if (keysA.length !== Object.keys(b).length) return false;
  return keysA.every(
    (key) => Object.prototype.hasOwnProperty.call(b, key) && Object.is(a[key], b[key]),
  );
}

function resolveCachedTheme(run: PreparedRun, themeSpec: PortableSpec["theme"]): ThemeTokens {
  const cache = run.themeCache;
  if (sameThemeSpec(cache.spec, themeSpec)) return cache.tokens;
  const tokens = resolvePipelineTheme(themeSpec, run.editionDefaults);
  cache.spec = typeof themeSpec === "object" && themeSpec !== null ? { ...themeSpec } : themeSpec;
  cache.tokens = tokens;
  return tokens;
}

/** Strictly replace labs, theme, and guides on a prepared run without inheriting omitted fields. */
function withLook(run: PreparedRun, look: PlotLook): Pick<PreparedRun, "normalized" | "theme"> {
  const { labs: _labs, theme: _theme, guides: _guides, ...plot } = run.normalized;
  return {
    normalized: {
      ...plot,
      ...(look.labs !== undefined && { labs: look.labs }),
      ...(look.theme !== undefined && { theme: look.theme }),
      ...(look.guides !== undefined && { guides: look.guides }),
    },
    theme: resolveCachedTheme(run, look.theme),
  };
}

/** One run of the shared part: layout adds its own messages to the lists. */
export function runAtSize(
  run: PreparedRun,
  {
    width,
    height,
    measureText,
    canvasThreshold,
  }: PlotSize & Pick<RunOptions, "measureText" | "canvasThreshold">,
  look?: PlotLook,
): PipelineRunState {
  return {
    ...run,
    ...(look !== undefined && withLook(run, look)),
    runId: allocatePipelineRunId(),
    options: {
      ...run.options,
      width,
      height,
      ...(measureText !== undefined && { measureText }),
      ...(canvasThreshold !== undefined && { canvasThreshold }),
    },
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
    themeCache: { spec: normalized.theme, tokens: theme },
    flip,
    prepared,
    trained,
    warnings,
    advisories,
  };
}
