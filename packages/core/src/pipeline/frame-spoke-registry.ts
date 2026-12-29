/**
 * Optional spoke-endpoint hook registered by `registerSpoke()`.
 *
 * Keeps `stats/spoke.ts` out of lean bundles that do not use `geom_spoke`.
 */
import type { ColumnTable } from "../table.js";
import type { LayerBinding } from "./types.js";

export type SpokeEndpointsHook = (
  binding: LayerBinding,
  table: ColumnTable,
  n: number,
) => { xend: Float64Array; yend: Float64Array };

let spokeHook: SpokeEndpointsHook | null = null;

export function registerSpokeEndpoints(hook: SpokeEndpointsHook): void {
  spokeHook = hook;
}

export function getSpokeEndpointsHook(): SpokeEndpointsHook | null {
  return spokeHook;
}
