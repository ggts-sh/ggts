/**
 * Stat → LayerFrame builder registry.
 *
 * Heavy stats (loess/smooth, density, contour, sf, …) live in separate modules
 * and register here. The full package entry registers everything; the lean
 * `@ggts-sh/core/render` entry registers nothing extra so identity charts
 * (scatter, plain line) do not pull those modules into the client graph.
 */
import type { RuntimeRowFilterClause } from "../runtime-filter.js";
import type { ColumnTable } from "../table.js";

import type { Advisory, FrameContext, LayerBinding, LayerFrame, PipelineWarning } from "./types.js";

export type StatFrameBuilder = (
  binding: LayerBinding,
  table: ColumnTable,
  groups: readonly number[],
  warnings: PipelineWarning[],
  advisories: Advisory[],
  binRange: [number, number] | undefined,
  functionDomain: [number, number] | undefined,
  filters?: readonly RuntimeRowFilterClause[],
) => LayerFrame | null;

export type InternalStatFrameBuilder = (
  binding: LayerBinding,
  table: ColumnTable,
  groups: readonly number[],
  context: FrameContext,
) => LayerFrame | null;

const builders = new Map<string, InternalStatFrameBuilder>();

/** Register (or replace) an internal stat frame builder accepting FrameContext. */
export function registerInternalStatFrame(stat: string, build: InternalStatFrameBuilder): void {
  builders.set(stat, build);
}

/** Register (or replace) a non-identity stat frame builder. */
export function registerStatFrame(stat: string, build: StatFrameBuilder): void {
  builders.set(stat, (binding, table, groups, context) =>
    build(
      binding,
      table,
      groups,
      context.warnings,
      context.advisories,
      context.binRange,
      context.functionDomain,
      context.rowFilters,
    ),
  );
}

/** Look up a registered builder; undefined if the stat is not loaded. */
export function getStatFrameBuilder(stat: string): InternalStatFrameBuilder | undefined {
  return builders.get(stat);
}
