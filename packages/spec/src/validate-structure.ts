/**
 * Data-free structural grammar checks (tier-2, opt-in via validate options).
 *
 * Implementation:
 *  - validate-structure-layers.ts — geom channels, rule/ribbon/computed-y forms, M2 layer rules
 *  - validate-structure-facet.ts — wrap XOR grid form
 *
 * Structural gate checks (color schemes, binned style breaks, guides, coord/facet)
 * are imported directly by structural-gate.ts so render-path callers skip layer checks.
 * Used only by validate() — not public surface.
 */

export { layerStructuralErrors } from "./validate-structure-layers.js";
export { facetStructuralErrors } from "./validate-structure-facet.js";
