/**
 * Factory for declaration-only geom components (decision 0001, mechanism A).
 *
 * Every <GeomX> component is a thin shell: it destructures nothing, passes
 * its live `$props()` proxy here, and this factory registers a layer
 * descriptor whose getters read the proxy — so prop updates flow into the
 * plot's derived spec without re-registration. Param keys come from
 * `GEOM_PARAM_KEYS` (#1039), not a hand-copied third argument.
 *
 * Init-time registration only (never in $effect); inert without a <GGPlot>
 * ancestor; unregisters on destroy (all measured in the M0a-1 spike).
 */
import { GEOM_PARAM_KEYS, type GeomName } from "@ggts-sh/spec";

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
