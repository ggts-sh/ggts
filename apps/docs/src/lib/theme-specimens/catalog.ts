import type { CATEGORICAL_SCHEME_NAMES } from "@ggts-sh/spec";

export type SchemeName = (typeof CATEGORICAL_SCHEME_NAMES)[number];

/**
 * Continuous z on the Macdonell man-count raster (thumbnail 8×6 window).
 * Pinned domain uses a mid interval so extremes clip visibly.
 */
export const RASTER_Z_DOMAIN = [15, 40] as const;
