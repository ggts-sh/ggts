/**
 * Smooth stat → LayerFrame (fitted y with optional SE band).
 */
import type { SmoothParams } from "@ggts-sh/spec";

import { statSmooth } from "../stats/smooth.js";
import type { ColumnTable } from "../table.js";

import { carriedColumns, removedStatWarning } from "./frame-helpers.js";
import { packSmoothLayerFrame } from "./frame-stats-smooth-frame.js";
import { makeColumnOf } from "./frame-stats-shared.js";
import { cachedStat } from "./stat-cache.js";
import { positionColumn } from "./temporal-position.js";
import type { FrameContext, LayerBinding, LayerFrame } from "./types.js";

export function buildSmoothFrame(
  binding: LayerBinding,
  table: ColumnTable,
  groups: readonly number[],
  context: FrameContext,
): LayerFrame {
  const { layer, index } = binding;
  const { warnings, advisories, statCache } = context;
  const carried = carriedColumns(binding, table);
  const columnOf = makeColumnOf(binding);
  const rawParams = (layer.params ?? {}) as SmoothParams;
  const params = {
    ...(rawParams.method !== undefined && { method: rawParams.method }),
    ...(rawParams.se !== undefined && { se: rawParams.se }),
    ...(rawParams.level !== undefined && { level: rawParams.level }),
    ...(rawParams.span !== undefined && { span: rawParams.span }),
    ...(rawParams.degree !== undefined && { degree: rawParams.degree }),
    ...(rawParams.n !== undefined && { n: rawParams.n }),
  };
  const result = cachedStat(statCache, statSmooth, {
    x: positionColumn(table, binding.xField!, binding.xConversion, binding.xTransform),
    y: positionColumn(table, binding.yField!, binding.yConversion, binding.yTransform),
    groups,
    carried,
    params,
  });
  removedStatWarning(result.dropped, index, "missing or non-finite x/y", warnings);
  if (result.droppedGroups > 0) {
    warnings.push({
      code: "smooth-group-dropped",
      message: `Layer ${index} (smooth): ${result.droppedGroups} group(s) too small or degenerate to fit have been dropped.`,
    });
  }
  if (result.methodInferred && result.x.length > 0) {
    advisories.push({
      code: "smooth-method-inferred",
      path: `layers.${index}`,
      chosen: `stat smooth using method = "${result.methodUsed}" (largest group ${result.methodUsed === "loess" ? "<" : ">="} 1000 rows; ggplot2 would escalate to gam, which ggts does not ship)`,
      howToOverride: `Set params.method ("lm" | "loess") on layer ${index}.`,
    });
  }
  return packSmoothLayerFrame(binding, table, result, columnOf, groups);
}
