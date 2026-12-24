import type { PortableSpec } from "@ggts-sh/spec";

import { sameValue } from "./equal-props.js";

/** Labels that only the layout reads. The others are titles of legends, which the scales read. */
const LAYOUT_LABELS: ReadonlySet<string> = new Set(["title", "subtitle", "caption", "x", "y"]);

/** A plot in two parts: a new `look` keeps the statistics and scales of `plot`. */
export type SplitPlot = {
  readonly plot: PortableSpec;
  readonly look: Pick<PortableSpec, "labs" | "theme">;
};

/** Split off the theme and the labels. If the rest is equal to `drawn`, it stays that object. */
export function splitPlotLook(spec: PortableSpec, drawn: PortableSpec | null): SplitPlot {
  const { labs, theme, ...rest } = spec;
  const titles = Object.entries(labs ?? {}).filter(([name]) => !LAYOUT_LABELS.has(name));
  const plot: PortableSpec = {
    ...rest,
    ...(titles.length > 0 && { labs: Object.fromEntries(titles) }),
  };
  return {
    plot: drawn !== null && sameValue(drawn, plot) ? drawn : plot,
    look: { ...(labs !== undefined && { labs }), ...(theme !== undefined && { theme }) },
  };
}
