/**
 * Shared internal binding / LayerFrame types used across pipeline phases.
 */
import type { PortableSpec } from "@ggts-sh/spec";

import type { RuntimeRowFilterClause } from "../runtime-filter.js";
import type { CellValue } from "../table.js";
import { DEFAULT_MISSING_COLOR } from "../scales/engine.js";

import type { StatCache } from "./stat-cache.js";
import type { Advisory, PipelineWarning } from "./types-advisory.js";
import type { ResolvedColorScale } from "./types-public.js";

export { NO_ROW } from "./types-no-row.js";
export type { ColorBinding, LayerBinding, RuleForm, StyleBinding } from "./types-binding.js";
export type { FinalizedLayerFrame, LayerFrame } from "./types-layer-frame.js";

/** Per-frame build context threaded from panel-frame grid construction. */
export interface FrameContext {
  readonly warnings: PipelineWarning[];
  readonly advisories: Advisory[];
  readonly binRange?: [number, number] | undefined;
  readonly functionDomain?: [number, number] | undefined;
  readonly datasets?: PortableSpec["datasets"] | undefined;
  readonly xDiscreteRisk?: boolean | undefined;
  readonly rowFilters?: readonly RuntimeRowFilterClause[] | undefined;
  readonly statCache?: StatCache | undefined;
}

/** Per-mark color lookup over a resolved scale with distinct NA/unknown fallbacks. */
export function colorOf(resolved: ResolvedColorScale, value: CellValue): string {
  if (value === null) return resolved.scale.naValue ?? DEFAULT_MISSING_COLOR;
  return resolved.scale.colorOf(value) ?? resolved.scale.unknownValue ?? DEFAULT_MISSING_COLOR;
}
