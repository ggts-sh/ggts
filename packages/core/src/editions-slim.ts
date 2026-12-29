/**
 * Slim defaults-edition tables: default + void themes only.
 */
import { VIRIDIS_RAMP_10 } from "./scales/viridis-ramp.js";
import { CATEGORICAL_PALETTE_10 } from "./scales/categorical-palette-default.js";
import {
  SLIM_THEMES,
  SLIM_THEMES_LEGACY,
  SLIM_THEMES_WEB,
  SLIM_THEMES_WEB_EDITION_4,
} from "./theme-slim.js";
import type { EditionDefaults } from "./editions-resolve.js";

export const EDITION_DEFAULTS_SLIM: Readonly<Record<number, EditionDefaults>> =
  /* @__PURE__ */ Object.freeze({
    1: /* @__PURE__ */ Object.freeze({
      categoricalPalette: CATEGORICAL_PALETTE_10,
      sequentialRamp: VIRIDIS_RAMP_10,
      themes: SLIM_THEMES_LEGACY,
    }),
    2: /* @__PURE__ */ Object.freeze({
      categoricalPalette: CATEGORICAL_PALETTE_10,
      sequentialRamp: VIRIDIS_RAMP_10,
      themes: SLIM_THEMES,
    }),
    3: /* @__PURE__ */ Object.freeze({
      categoricalPalette: CATEGORICAL_PALETTE_10,
      sequentialRamp: VIRIDIS_RAMP_10,
      themes: SLIM_THEMES_WEB,
    }),
    4: /* @__PURE__ */ Object.freeze({
      categoricalPalette: CATEGORICAL_PALETTE_10,
      sequentialRamp: VIRIDIS_RAMP_10,
      themes: SLIM_THEMES_WEB_EDITION_4,
    }),
  });
