/**
 * Count stat → LayerFrame.
 */
import { statCount } from "../stats/count.js";
import { ColumnTable, type CellValue } from "../table.js";
import { scaleTransform } from "../scales/transform.js";

import { carriedColumns, removedStatWarning } from "./frame-helpers.js";
import { binIdColumn } from "./binned-scale.js";
import { makeColumnOf, shouldAggregateOnSemanticTemporalX } from "./frame-stats-shared.js";
import { statLayerFrame } from "./layer-frame.js";
import { forwardMeasureOnce } from "./stat-measure-transform.js";
import { cachedStat } from "./stat-cache.js";
import { positionColumn, positionValuesToNumeric } from "./temporal-position.js";
import type { FrameContext, LayerBinding, LayerFrame } from "./types.js";

/**
 * Binned count: aggregate by STABLE INTEGER BIN ID (the discrete key), then
 * restore transformed bin centers (rendered `xNumeric`) and their semantic
 * inverse-center values (`xValues`, for tooltips/candidates) after counting.
 * Out-of-range rows (bin id −1) are dropped like any missing x.
 */
function binnedCountX(
  binding: LayerBinding,
  table: ColumnTable,
): { countX: (CellValue | null)[] } | null {
  if (binding.xBinning === undefined) return null;
  const transformed = positionColumn(
    table,
    binding.xField!,
    binding.xConversion,
    binding.xTransform,
  );
  const ids = binIdColumn(transformed, binding.xBinning);
  return { countX: Array.from(ids, (id) => (id < 0 ? null : id)) };
}

export function buildCountFrame(
  binding: LayerBinding,
  table: ColumnTable,
  groups: readonly number[],
  context: FrameContext,
): LayerFrame {
  const { index } = binding;
  const { warnings, statCache } = context;
  const carried = carriedColumns(binding, table);
  const columnOf = makeColumnOf(binding);
  const xField = binding.xField!;
  const binned = binnedCountX(binding, table);
  const parsedX = table.parsed(
    xField,
    binding.xConversion.sourceParser,
    binding.xConversion.options,
  );
  const temporalX =
    binned === null && shouldAggregateOnSemanticTemporalX(binding, parsedX.decision.status);
  const transformedContinuousX =
    binned === null && !temporalX && binding.xTransform !== undefined
      ? positionColumn(table, xField, binding.xConversion, binding.xTransform)
      : null;
  const countX: readonly (CellValue | null)[] =
    binned === null
      ? temporalX
        ? Array.from(parsedX.semantic, (value, row) => (parsedX.valid[row] === 1 ? value : null))
        : transformedContinuousX === null
          ? table.column(xField)
          : Array.from(transformedContinuousX, (value) => (Number.isFinite(value) ? value : null))
      : binned.countX;
  const result = cachedStat(statCache, statCount, {
    x: countX,
    groups,
    weights: binding.weightField === null ? null : table.numeric(binding.weightField),
    carried,
  });
  removedStatWarning(
    result.dropped,
    index,
    "missing x or non-finite weight before counting",
    warnings,
  );

  // Binned: result.x holds bin ids; restore transformed centers (rendered) and
  // semantic inverse-center values (tooltip/candidate), and retain the bin ids.
  const centers = binding.xBinning?.centers;
  const xInverse = binding.xTransform?.transform ?? scaleTransform("identity");
  const displayX: CellValue[] =
    binned === null
      ? transformedContinuousX === null
        ? result.x
        : result.x.map((value) => xInverse.inverse(value as number))
      : result.x.map((id) => xInverse.inverse(centers![id as number]!));
  // Count only forwards y when y is explicitly after_stat(count) — not as a default.
  const yNumeric =
    binding.yStatColumn === "count" ? forwardMeasureOnce(result.count, binding.yTransform) : null;
  return statLayerFrame({
    binding,
    table,
    n: result.x.length,
    x: {
      values: displayX,
      numeric:
        binned === null
          ? temporalX || transformedContinuousX !== null
            ? Float64Array.from(result.x, (value) =>
                typeof value === "number" ? value : Number.NaN,
              )
            : positionValuesToNumeric(result.x, binding.xConversion).values
          : Float64Array.from(result.x, (id) => centers![id as number]!),
    },
    y: { numeric: yNumeric },
    groups: result.groups,
    inputGroups: groups,
    columns: { count: result.count },
    columnOf: columnOf(result, displayX),
    lineage: "none",
    afterStatColor: true,
    extras: {
      bin:
        binned === null
          ? null
          : { xId: Int32Array.from(result.x, (id) => id as number), yId: null },
    },
  });
}
