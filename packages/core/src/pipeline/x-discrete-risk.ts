import type { ColumnTable } from "../table.js";

import { positionFieldType, xConversionOf } from "./temporal-position.js";
import type { LayerBinding } from "./types.js";

/**
 * Plot-level risk that the shared x scale trains as band/binned, mirroring
 * `collectMappedXEvidence`: an explicit discrete x type, any bar/col layer
 * with a non-bin stat (bar discretization), or any nominal x field. When any
 * layer carries the risk, the auto-align rescue must not rewrite frames — a
 * band scale cannot map the numeric-only shared-grid rows. Conservative by
 * design: a false positive only keeps today's identity behavior.
 */
export function xDiscreteRiskOf(
  bindings: readonly LayerBinding[],
  tables: readonly ColumnTable[],
  xType: string | undefined,
): boolean {
  if (xType === "band" || xType === "binned") return true;
  for (let i = 0; i < bindings.length; i++) {
    const binding = bindings[i]!;
    const geom = binding.layer.geom;
    if ((geom === "bar" || geom === "col") && binding.layer.stat !== "bin") return true;
    const field = binding.xField;
    const table = tables[i];
    if (field === null || table === undefined || !table.has(field)) continue;
    if (positionFieldType(table, field, xConversionOf(binding)) === "nominal") return true;
  }
  return false;
}
