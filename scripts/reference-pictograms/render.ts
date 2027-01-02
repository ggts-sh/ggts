/**
 * Shared renderer for dogfooded 30x30px Reference mini-SVG pictograms.
 * Every pictogram is rendered by @ggts-sh/core's renderToSVGString using
 * theme("sparkline") at a 60x60 logical viewBox and displayed at 30x30 CSS px.
 */
import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { aes, gg, guideNone, type GGBuilder } from "@ggts-sh/spec";

registerAll();

export const GRAMMAR_SECTION_SLUGS = [
  "geoms",
  "stats",
  "positions",
  "scales",
  "facets",
  "coords",
] as const;

export type GrammarSectionSlug = (typeof GRAMMAR_SECTION_SLUGS)[number];

/** Well-separated sentinel hex tokens accepted by PortableSpec validation, swapped to site CSS vars. */
export const INK = "#111214";
export const ACCENT = "#008899";
export const MUTED = "#707882";
export const LINE = "#d8d4ca";

const TOKEN_REPLACEMENTS: readonly (readonly [string, string])[] = [
  [INK, "var(--site-ink)"],
  [ACCENT, "var(--site-accent)"],
  [MUTED, "var(--site-muted)"],
  [LINE, "var(--site-line)"],
];

const NON_POSITION_HIDDEN_GUIDES = {
  color: guideNone(),
  fill: guideNone(),
  size: guideNone(),
  linewidth: guideNone(),
  shape: guideNone(),
  linetype: guideNone(),
  alpha: guideNone(),
};

const HIDDEN_GUIDES = {
  x: guideNone(),
  y: guideNone(),
  ...NON_POSITION_HIDDEN_GUIDES,
};

/** Fixed layer aesthetic helper (`{ value: ... }`) for pictogram marks. */
export function fixedAes(opts: {
  color?: string;
  fill?: string;
  alpha?: number;
  size?: number;
  linewidth?: number;
}): Parameters<typeof aes>[0] {
  return {
    ...(opts.color !== undefined && { color: { value: opts.color } }),
    ...(opts.fill !== undefined && { fill: { value: opts.fill } }),
    ...(opts.alpha !== undefined && { alpha: { value: opts.alpha } }),
    ...(opts.size !== undefined && { size: { value: opts.size } }),
    ...(opts.linewidth !== undefined && { linewidth: { value: opts.linewidth } }),
  };
}

/** Create a chrome-free sparkline builder ready for a compact pictogram layer. */
export function miniPlot(
  data: readonly Record<string, unknown>[],
  mapping: Parameters<typeof aes>[0],
): GGBuilder {
  return gg(data, aes(mapping)).guides(HIDDEN_GUIDES).labs({ x: "", y: "" }).theme("sparkline");
}

/** Create a compact icon builder with structural L-axes (no ticks, labels, or grid). */
export function miniAxesPlot(
  data: readonly Record<string, unknown>[],
  mapping: Parameters<typeof aes>[0],
): GGBuilder {
  return gg(data, aes(mapping)).guides(NON_POSITION_HIDDEN_GUIDES).labs({ x: "", y: "" }).theme({
    name: "sparkline",
    axisLineX: true,
    axisLineY: true,
    axisLine: MUTED,
    axisLineWidth: 2,
    ticksX: false,
    ticksY: false,
    labelsX: false,
    labelsY: false,
  });
}

/**
 * Render a ggts builder to a decorative 30x30 inline SVG string.
 * Removes redundant role="img", aria-label, and <title> because adjacent link
 * text names the symbol.
 */
export function renderPictogram(builder: GGBuilder, idPrefix: string): string {
  const raw = renderToSVGString(builder, {
    width: 60,
    height: 60,
    idPrefix,
  });
  let svg = raw
    .replaceAll(/<title>[\s\S]*?<\/title>/g, "")
    .replace(/\s+role="img"/, "")
    .replace(/\s+aria-label="[^"]*"/, "")
    .replace(
      /^<svg\b([^>]*?)\bwidth="[^"]*"\s+height="[^"]*"/,
      '<svg$1width="30" height="30" aria-hidden="true" focusable="false"',
    );
  for (const [hex, cssVar] of TOKEN_REPLACEMENTS) {
    svg = svg.replaceAll(hex, cssVar);
  }
  return svg;
}
