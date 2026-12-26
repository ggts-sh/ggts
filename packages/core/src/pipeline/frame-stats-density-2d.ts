/**
 * density_2d / density_2d_filled → LayerFrame of isoline vertices (#802).
 *
 * Path series keyed by (group × piece). after_stat level for tooltips / fill.
 */
import type { Density2dParams } from "@ggts-sh/spec";

import {
  computeDensity2dSurfaces,
  extractDensity2dContours,
  type Density2dSurfaceInput,
} from "../stats/density-2d.js";
import type { ColumnTable } from "../table.js";

import { carriedColumns, removedStatWarning } from "./frame-helpers.js";
import { makeColumnOf, pickDefined } from "./frame-stats-shared.js";
import { statLayerFrame } from "./layer-frame.js";
import { cachedStat } from "./stat-cache.js";
import { positionColumn } from "./temporal-position.js";
import type { FrameContext, LayerBinding, LayerFrame } from "./types.js";

export function buildDensity2dFrame(
  binding: LayerBinding,
  table: ColumnTable,
  groups: readonly number[],
  context: FrameContext,
): LayerFrame {
  const { layer, index } = binding;
  const { warnings, statCache } = context;
  const filled =
    layer.geom === "density_2d_filled" ||
    // stat may be density_2d_filled after normalize (hand LayerSpec union).
    (layer as { stat?: string }).stat === "density_2d_filled";
  const carried = carriedColumns(binding, table);
  const columnOf = makeColumnOf(binding);
  const baseParams = (layer.params ?? {}) as Density2dParams;
  const surfaceInput: Density2dSurfaceInput = {
    x: positionColumn(table, binding.xField!, binding.xConversion, binding.xTransform),
    y: positionColumn(table, binding.yField!, binding.yConversion, binding.yTransform),
    groups,
    ...pickDefined(baseParams, ["h", "adjust", "n"]),
  };
  const surfaces = cachedStat(statCache, computeDensity2dSurfaces, surfaceInput);
  const extracted = extractDensity2dContours(surfaces, {
    carried,
    bins: baseParams.bins,
    breaks: baseParams.breaks,
    binwidth: baseParams.binwidth,
    filled,
  });
  const result =
    statCache === undefined
      ? extracted
      : {
          ...extracted,
          carried: Object.fromEntries(
            Object.entries(extracted.carried).map(([name, cells]) => [
              name,
              cells.map((cell) => (cell instanceof Date ? new Date(cell.getTime()) : cell)),
            ]),
          ),
        };
  removedStatWarning(
    result.dropped,
    index,
    "missing or non-finite x/y before density_2d",
    warnings,
  );
  if (result.droppedGroups > 0) {
    warnings.push({
      code: "density-2d-group-dropped",
      message: `Layer ${index} (${layer.geom}): ${result.droppedGroups} group(s) with fewer than two points or no contours were dropped.`,
    });
  }
  if (filled && result.openRingsDropped > 0) {
    warnings.push({
      code: "density-2d-filled-open-dropped",
      message: `Layer ${index} (density_2d_filled): dropped ${result.openRingsDropped} open isoline ring(s); v1 fills closed rings only.`,
    });
  }

  // One path series per (source group × polyline piece) — levels stay in `level`.
  const pieceKey = new Map<string, number>();
  const outGroups: number[] = [];
  let next = 0;
  for (let i = 0; i < result.groups.length; i++) {
    const key = `${result.groups[i]!}\0${result.piece[i]!}\0${result.level[i]!}`;
    let id = pieceKey.get(key);
    if (id === undefined) {
      id = next++;
      pieceKey.set(key, id);
    }
    outGroups.push(id);
  }

  const computed = { level: result.level, density: result.density };
  return statLayerFrame({
    binding,
    table,
    n: result.x.length,
    x: { numeric: result.x },
    y: { numeric: result.y },
    groups: outGroups,
    inputGroups: groups,
    columns: computed,
    columnOf: columnOf(result, null),
    lineage: "none",
    afterStatColor: true,
  });
}
