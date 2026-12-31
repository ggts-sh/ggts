/**
 * Public factory for declaration-only geom components (decision 0001, mechanism A).
 *
 * Looks up `GEOM_PARAM_KEYS[geom]` and delegates to `registerGeomLayer` in
 * `./layer.svelte.js`. Generated `<Geom*>` shells call `registerGeomLayer`
 * directly with their inlined per-geom keys so lean bundles exclude the full
 * 49-geom `GEOM_PARAM_KEYS` map.
 *
 * Init-time registration only (never in $effect); inert without a <GGPlot>
 * ancestor; unregisters on destroy (all measured in the M0a-1 spike).
 */
import { GEOM_PARAM_KEYS } from "@ggts-sh/spec/internal";
import { type GeomName } from "@ggts-sh/spec";

import { registerGeomLayer, type GeomProps } from "./layer.svelte.js";

export type { GeomProps } from "./layer.svelte.js";

/**
 * Register a geom layer from a component's live props proxy (passed as an
 * accessor so the proxy is only ever read lazily, inside the descriptor's
 * getters). Param whitelist is `GEOM_PARAM_KEYS[geom]`; aes/stat/position/
 * positionParams travel structurally.
 */
export function createGeomLayer(geom: GeomName, getProps: () => GeomProps): void {
  const paramKeys = GEOM_PARAM_KEYS[geom];
  if (paramKeys === undefined) {
    throw new Error(`createGeomLayer: no GEOM_PARAM_KEYS entry for geom "${geom}"`);
  }
  registerGeomLayer(geom, getProps, paramKeys);
}
