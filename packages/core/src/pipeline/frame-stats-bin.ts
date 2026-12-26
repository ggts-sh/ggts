/**
 * Bin (histogram) stat → LayerFrame with shared or free break grids.
 */
import type { BarParams } from "@ggts-sh/spec";

import { statBin } from "../stats/bin.js";
import type { ColumnTable } from "../table.js";

import { carriedColumns, removedStatWarning } from "./frame-helpers.js";
import { packBinLayerFrame } from "./frame-stats-bin-frame.js";
import { makeColumnOf } from "./frame-stats-shared.js";
import { cachedStat } from "./stat-cache.js";
import { positionColumn } from "./temporal-position.js";
import type { FrameContext, LayerBinding, LayerFrame } from "./types.js";

export function buildBinFrame(
  binding: LayerBinding,
  table: ColumnTable,
  groups: readonly number[],
  context: FrameContext,
): LayerFrame {
  const { layer, index } = binding;
  const { warnings, advisories, binRange, statCache } = context;
  const carried = carriedColumns(binding, table);
  const columnOf = makeColumnOf(binding);
  const rawParams = (layer.params ?? {}) as BarParams;
  const params = {
    ...(rawParams.bins !== undefined && { bins: rawParams.bins }),
    ...(rawParams.binwidth !== undefined && { binwidth: rawParams.binwidth }),
    ...(rawParams.boundary !== undefined && { boundary: rawParams.boundary }),
    ...(rawParams.center !== undefined && { center: rawParams.center }),
    ...(rawParams.closed !== undefined && { closed: rawParams.closed }),
  };
  const result = cachedStat(statCache, statBin, {
    x: positionColumn(table, binding.xField!, binding.xConversion, binding.xTransform),
    groups,
    weights: binding.weightField === null ? null : table.numeric(binding.weightField),
    carried,
    params,
    // Fixed-x facets share one break grid across panels (ggplot2 derives
    // breaks from the shared scale dimension); free_x omits this.
    ...(binRange !== undefined && { range: binRange }),
  });
  removedStatWarning(result.dropped, index, "missing or non-finite x before binning", warnings);
  if (result.usedDefaultBins && result.x.length > 0) {
    // Hadley lesson 12 — the model advisory: geom_histogram's
    // "`stat_bin()` using `bins = 30`. Pick better value with `binwidth`."
    advisories.push({
      code: "bin-default-bins",
      path: `layers.${index}`,
      chosen: "stat bin using bins = 30",
      howToOverride: `Set params.binwidth (preferred — a width meaningful for the data) or params.bins on layer ${index}.`,
    });
  }
  return packBinLayerFrame(binding, table, result, columnOf, groups);
}
