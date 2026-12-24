/**
 * Named sequential / diverging-ish continuous color schemes (viridis family).
 *
 * 10-stop tables are public-domain / CC0 matplotlib-style samples of the
 * viridis, plasma, inferno, and cividis maps (clean-room hex tables — not
 * ggplot2 R source). Turbo is Google's colormap (Apache-2.0); see NOTICE.
 *
 * {@link VIRIDIS_RAMP_10} is re-exported as the `viridis` entry so edition
 * identity checks (`=== VIRIDIS_RAMP_10`) remain valid.
 */
import { hexStops } from "./hex-stops.js";
import { VIRIDIS_RAMP_10 } from "./viridis-ramp.js";

const PLASMA_RAMP_10 = /* @__PURE__ */ hexStops(
  "0d088746039f7201a89c179ebd3786d8576bed7953fb9f3afdca26f0f921",
);

const INFERNO_RAMP_10 = /* @__PURE__ */ hexStops(
  "0000041b0c414a0c6b781c6da52c60cf4446ed6925fb9a07f7d13dfcffa4",
);

const CIVIDIS_RAMP_10 = /* @__PURE__ */ hexStops(
  "00224e1235703b496c575d6d7071738a8678a59c74c3b369e1cc55fee838",
);

/** Google turbo (Apache-2.0) — see repo NOTICE. */
const TURBO_RAMP_10 = /* @__PURE__ */ hexStops(
  "30123b4662d736aaf91ae4b672fe5ec8ef34faba39f66b19ca2a047a0403",
);

/**
 * Registry keyed by portable scheme name. `viridis` is the same array
 * reference as {@link VIRIDIS_RAMP_10}. Public consumers resolve via
 * {@link sequentialSchemeRamp}; named tables stay module-private.
 */
const SEQUENTIAL_SCHEME_RAMPS = {
  viridis: VIRIDIS_RAMP_10,
  plasma: PLASMA_RAMP_10,
  inferno: INFERNO_RAMP_10,
  cividis: CIVIDIS_RAMP_10,
  turbo: TURBO_RAMP_10,
} as const;

type SequentialSchemeName = keyof typeof SEQUENTIAL_SCHEME_RAMPS;

function isSequentialSchemeName(name: string): name is SequentialSchemeName {
  return Object.hasOwn(SEQUENTIAL_SCHEME_RAMPS, name);
}

/** Resolve a portable scheme name to its 10-stop ramp, or undefined. */
export function sequentialSchemeRamp(name: string | undefined): readonly string[] | undefined {
  if (name === undefined) return undefined;
  return isSequentialSchemeName(name) ? SEQUENTIAL_SCHEME_RAMPS[name] : undefined;
}
