/**
 * bin_2d stat → LayerFrame with rectangular bin edges for edgeRectsBatch.
 */
import { compileRuntimeRowIndexFilter } from "../runtime-filter.js";
import type { CellValue, ColumnTable } from "../table.js";

import { statBin2d } from "../stats/bin-2d.js";

import { carriedColumns, removedStatWarning } from "./frame-helpers.js";
import { colorColumns, makeColumnOf } from "./frame-stats-shared.js";
import { statLayerFrame } from "./layer-frame.js";
import { cachedStat } from "./stat-cache.js";
import { positionColumn } from "./temporal-position.js";
import type { FrameContext, LayerBinding, LayerFrame } from "./types.js";

export function buildBin2dFrame(
  binding: LayerBinding,
  table: ColumnTable,
  groups: readonly number[],
  context: FrameContext,
): LayerFrame {
  const { layer, index } = binding;
  const { warnings, advisories, rowFilters: filters, statCache } = context;
  const carried = carriedColumns(binding, table);
  const columnOf = makeColumnOf(binding);
  const rawParams = (layer.params ?? {}) as {
    bins?: number;
    binwidth?: number;
    drop?: boolean;
  };
  const params = {
    ...(rawParams.bins !== undefined && { bins: rawParams.bins }),
    ...(rawParams.binwidth !== undefined && { binwidth: rawParams.binwidth }),
    ...(rawParams.drop !== undefined && { drop: rawParams.drop }),
  };
  const result = cachedStat(statCache, statBin2d, {
    x: positionColumn(table, binding.xField!, binding.xConversion, binding.xTransform),
    y: positionColumn(table, binding.yField!, binding.yConversion, binding.yTransform),
    groups,
    weights: binding.weightField === null ? null : table.numeric(binding.weightField),
    carried,
    params,
  });
  removedStatWarning(result.dropped, index, "missing or non-finite x/y before bin_2d", warnings);
  if (result.usedDefaultBins && result.x.length > 0) {
    advisories.push({
      code: "bin-default-bins",
      path: `layers.${index}`,
      chosen: "stat bin_2d using bins = 30",
      howToOverride: `Set params.bins or params.binwidth on layer ${index}.`,
    });
  }

  const statClauses = filters?.filter((clause) => clause.source === "stat") ?? [];
  const unfilteredPaint =
    statClauses.length === 0
      ? null
      : colorColumns(binding, columnOf(result, null), {
          count: result.count,
          density: result.density,
          ncount: result.ncount,
          ndensity: result.ndensity,
        });
  let output = result;
  if (statClauses.length > 0) {
    const computed: Record<string, ArrayLike<CellValue>> = {
      ...result.carried,
      x: result.x,
      y: result.y,
      xmin: result.xmin,
      xmax: result.xmax,
      ymin: result.ymin,
      ymax: result.ymax,
      count: result.count,
      density: result.density,
      ncount: result.ncount,
      ndensity: result.ndensity,
      groups: result.groups,
    };
    const accepts = compileRuntimeRowIndexFilter(statClauses, (field) => {
      const values = computed[field];
      return values === undefined ? [] : (values as unknown as readonly CellValue[]);
    });
    const kept: number[] = [];
    for (let row = 0; row < result.x.length; row++) {
      if (accepts(row)) kept.push(row);
    }
    if (kept.length !== result.x.length) {
      const subsetFloat = (values: Float64Array): Float64Array => {
        const out = new Float64Array(kept.length);
        for (let i = 0; i < kept.length; i++) out[i] = values[kept[i]!]!;
        return out;
      };
      const subsetCell = (values: readonly CellValue[]): CellValue[] => {
        const out: CellValue[] = Array.from({ length: kept.length });
        for (let i = 0; i < kept.length; i++) out[i] = values[kept[i]!]!;
        return out;
      };
      const subsetCarried: Record<string, CellValue[]> = {};
      for (const [name, values] of Object.entries(result.carried)) {
        subsetCarried[name] = subsetCell(values);
      }
      output = {
        ...result,
        x: subsetFloat(result.x),
        y: subsetFloat(result.y),
        xmin: subsetFloat(result.xmin),
        xmax: subsetFloat(result.xmax),
        ymin: subsetFloat(result.ymin),
        ymax: subsetFloat(result.ymax),
        count: subsetFloat(result.count),
        density: subsetFloat(result.density),
        ncount: subsetFloat(result.ncount),
        ndensity: subsetFloat(result.ndensity),
        groups: kept.map((row) => result.groups[row]!),
        carried: subsetCarried,
      };
    }
  }

  const columns: Record<string, Float64Array> = {
    count: output.count,
    density: output.density,
    ncount: output.ncount,
    ndensity: output.ndensity,
  };

  const frame = statLayerFrame({
    binding,
    table,
    n: output.x.length,
    x: { numeric: output.x },
    y: { numeric: output.y },
    groups: output.groups,
    inputGroups: groups,
    columns,
    columnOf: columnOf(output, null),
    lineage: "none",
    afterStatColor: true,
    extras: {
      xmin: output.xmin,
      xmax: output.xmax,
      ymin: output.ymin,
      ymax: output.ymax,
    },
  });
  return unfilteredPaint === null
    ? frame
    : {
        ...frame,
        colorCatalogValues: unfilteredPaint.colorValues,
        fillCatalogValues: unfilteredPaint.fillValues,
      };
}
