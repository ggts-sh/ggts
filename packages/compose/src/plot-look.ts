import type { PortableSpec } from "@ggts-sh/spec";

import { sameValue } from "./equal-props.js";

/** A plot in two parts: a new `look` keeps the statistics and scales of `plot`. */
export type SplitPlot = {
  readonly plot: PortableSpec;
  readonly look: Pick<PortableSpec, "labs" | "theme" | "guides">;
};

/** Split off labs, theme, and guides. If the rest is equal to `drawn`, it stays that object. */
export function splitPlotLook(spec: PortableSpec, drawn: PortableSpec | null): SplitPlot {
  const { labs, theme, guides, ...rest } = spec;
  const plot: PortableSpec = rest;
  return {
    plot: drawn !== null && sameValue(drawn, plot) ? drawn : plot,
    look: {
      ...(labs !== undefined && { labs }),
      ...(theme !== undefined && { theme }),
      ...(guides !== undefined && { guides }),
    },
  };
}
