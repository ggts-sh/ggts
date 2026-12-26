/**
 * Resolve global color and fill scales for a pipeline run.
 */
import type { PortableSpec } from "@ggts-sh/spec";

import type { EditionDefaults } from "../editions.js";
import type { ColumnTable } from "../table.js";

import { resolveColorScale } from "./scale-color.js";
import type { Advisory, LayerBinding, LayerFrame, PipelineWarning, RunOptions } from "./types.js";

export function trainPipelineColorScales(input: {
  scalesConfig: NonNullable<PortableSpec["scales"]>;
  allFrames: readonly LayerFrame[];
  bindings: readonly LayerBinding[];
  table: ColumnTable;
  /** Unfiltered bound table; supplies the stable color/fill value catalog. */
  sourceTable: ColumnTable;
  options: Pick<RunOptions, "prevScales">;
  editionDefaults: EditionDefaults;
  warnings: PipelineWarning[];
  advisories: Advisory[];
}): {
  colorResolution: ReturnType<typeof resolveColorScale>;
  fillResolution: ReturnType<typeof resolveColorScale>;
} {
  const {
    scalesConfig,
    allFrames,
    bindings,
    table,
    sourceTable,
    options,
    editionDefaults,
    warnings,
    advisories,
  } = input;

  const colorResolution = resolveColorScale(
    "color",
    allFrames,
    bindings,
    table,
    sourceTable,
    scalesConfig.color,
    options.prevScales?.["color"] ?? null,
    warnings,
    advisories,
    editionDefaults,
  );
  const fillResolution = resolveColorScale(
    "fill",
    allFrames,
    bindings,
    table,
    sourceTable,
    scalesConfig.fill,
    options.prevScales?.["fill"] ?? null,
    warnings,
    advisories,
    editionDefaults,
  );

  return { colorResolution, fillResolution };
}
