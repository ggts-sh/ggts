/**
 * Positional scale training: linear / log / time (continuous, config-aware)
 * and band (discrete), plus the value-stable categorical color scale built on
 * scales/state.ts.
 *
 * Hand-rolled mapping math (no d3-scale — decision records 0007/0008).
 *
 * Modules:
 *  - train-types.ts — ContinuousScale / BandScale / ColorScale
 *  - train-continuous.ts — nice/extent + trainContinuous
 *  - train-band.ts — bandKey + trainBand
 *  - train-color.ts — trainColor
 *
 * This file re-exports them, so callers import scale training from one path.
 */

// Re-export for callers that import ScaleConfigError from ./train.js.
export { ScaleConfigError } from "./scale-error.js";

// Re-export the palettes for editions and tests (same ES binding, so identity
// === checks hold).
export {
  CANVA_PALETTE,
  CATEGORICAL_PALETTE_10,
  CATEGORICAL_SCHEMES,
  COLORBLIND_PALETTE,
  ECONOMIST_PALETTE,
  FEW_DARK_PALETTE,
  FEW_LIGHT_PALETTE,
  FEW_PALETTE,
  FIVETHIRTYEIGHT_PALETTE,
  FLEXOKI_PALETTE,
  IPSUM_PALETTE,
  PANDER_PALETTE,
  PTOL_PALETTE,
  SOLARIZED_PALETTE,
  STATA_PALETTE,
  TABLEAU20_PALETTE,
  TABLEAU_COLORBLIND_PALETTE,
  TABLEAU_HUE_CIRCLE_PALETTE,
  TABLEAU_JEWEL_BRIGHT_PALETTE,
  TABLEAU_SEATTLE_GRAYS_PALETTE,
  WSJ_BLACK_GREEN_PALETTE,
  WSJ_DEM_REP_PALETTE,
  WSJ_PALETTE,
  WSJ_RED_GREEN_PALETTE,
  WSJ_RGBY_PALETTE,
} from "./categorical-palettes.js";

export type { BandScale, ColorScale, ContinuousScale, PositionScale } from "./train-types.js";

export type { ContinuousConfig } from "./train-continuous.js";
export {
  finiteExtent,
  niceLinearDomain,
  trainContinuous,
  trainLinear,
} from "./train-continuous.js";

export { bandKey, trainBand } from "./train-band.js";

export { trainColor } from "./train-color.js";
