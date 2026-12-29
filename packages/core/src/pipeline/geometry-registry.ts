/**
 * Geom → batch builder registry for scene geometry.
 *
 * The full package registers every geom; `@ggts-sh/core/render` registers the
 * common identity chart set (point/line/path/col/bar/area/rule/text/…) so
 * specialty geoms (smooth ribbon, violin, hex, sf, …) stay out of lean graphs.
 * Work that only one geom needs in other phases registers here as a hook, for
 * the same reason.
 */
import type { PortableSpec } from "@ggts-sh/spec";

import type { GeometryBatch } from "../scene.js";

import type { ColumnTable } from "../table.js";
import type { StackBandDiagnosticsInput } from "./stack-band-diagnostics.js";
import type {
  Advisory,
  LayerBinding,
  LayerFrame,
  PipelineWarning,
  ResolvedColorScale,
} from "./types.js";
import type { Frame } from "./geometry-shared.js";
import type { ResolvedStyleScales } from "./geometry-style.js";

/** Panels that repeat a layer pass the same frame, so a builder must not write to it. */
export type GeometryBatchBuilder = (
  frame: LayerFrame,
  fx: Frame,
  color: ResolvedColorScale | null,
  fill: ResolvedColorScale | null,
  styles: ResolvedStyleScales,
  warnings: PipelineWarning[],
) => GeometryBatch[];

export interface GeomHooks {
  /** Build the frame from the panel rows. Null selects the usual stat or identity frame. */
  frame?: (
    binding: LayerBinding,
    table: ColumnTable,
    groups: readonly number[],
    warnings: PipelineWarning[],
    advisories: Advisory[],
    context: { datasets: PortableSpec["datasets"]; xDiscreteRisk: boolean },
  ) => LayerFrame | null;
  /** Populate derived identity columns (e.g. spoke endpoints) inside buildIdentityFrame. */
  identity?: (frame: LayerFrame) => void;
  /** Add mark edges to the identity frame before the scales train. */
  expand?: (frame: LayerFrame, warnings: PipelineWarning[]) => void;
  /** Apply geom-specific position adjustment before bar-like fallback. Return true when handled. */
  position?: (frame: LayerFrame) => boolean;
  /** Complete the projected batches of one panel. */
  finish?: (
    batches: GeometryBatch[],
    frame: LayerFrame,
    panel: { width: number; height: number; clip: boolean },
    warnings: PipelineWarning[],
  ) => GeometryBatch[];
  /** Check all the layers after the panel layout. It runs once for each plot. */
  checkLayout?: (input: StackBandDiagnosticsInput) => PipelineWarning[];
}

const builders = new Map<string, GeometryBatchBuilder>();
const hooksByGeom = new Map<string, GeomHooks>();

/** A new builder without hooks keeps the hooks that the geom already has. */
export function registerGeomBatch(
  geom: string,
  build: GeometryBatchBuilder,
  hooks?: GeomHooks,
): void {
  builders.set(geom, build);
  if (hooks !== undefined) hooksByGeom.set(geom, hooks);
}

export function getGeomBatchBuilder(geom: string): GeometryBatchBuilder | undefined {
  return builders.get(geom);
}

export function getGeomHooks(geom: string): GeomHooks | undefined {
  return hooksByGeom.get(geom);
}
