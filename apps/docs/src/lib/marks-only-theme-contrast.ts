/**
 * Marks-only themes (void / map / solid) paint transparent paper and dark ink.
 * On the light site that reads correctly; on the dark docs shell the same ink
 * disappears into the page background.
 *
 * Other built-ins keep opaque paper, so they stay legible without this path.
 * Role values match the dark-site shell tokens in styles/tokens.css.
 */
import type { ThemeName, ThemeSpec } from "@ggts-sh/spec";

import type { DocsAppearance } from "./docs-appearance.js";

/** Built-in themes with paper+panel "none" — marks and type sit on the host. */
export const MARKS_ONLY_THEME_NAMES = [
  "void",
  "map",
  "solid",
] as const satisfies readonly ThemeName[];

export type MarksOnlyThemeName = (typeof MARKS_ONLY_THEME_NAMES)[number];

const MARKS_ONLY = new Set<string>(MARKS_ONLY_THEME_NAMES);

/**
 * High-contrast chart roles when the docs shell is dark.
 *
 * Intentionally omits interactionInk / toolActive / tooltip*: transparent-paper
 * themes keep a white tooltipPaper halo under dark interactionInk (see themed()
 * in core). Remapping interactionInk to light ink without a matching dark
 * tooltipPaper made hover/zoom axis labels white-on-white.
 */
export const MARKS_ONLY_DARK_SITE_ROLES = {
  ink: "#edebe6",
  stripText: "#edebe6",
  axisText: "#a8aeb7",
  axisLine: "#edebe6",
  tickColor: "#edebe6",
} as const satisfies Pick<ThemeSpec, "ink" | "stripText" | "axisText" | "axisLine" | "tickColor">;

export type MarksOnlyDarkSiteRoles = typeof MARKS_ONLY_DARK_SITE_ROLES;

export function isMarksOnlyTheme(name: string): name is MarksOnlyThemeName {
  return MARKS_ONLY.has(name);
}

/**
 * CSS custom properties for gallery ExampleLiveFrame when a marks-only theme
 * sits on the dark docs shell. Empty when light or the theme has opaque paper.
 * Host vars override `var(--gg-*, fallback)` on the rendered SVG.
 */
export function marksOnlyDarkSiteCssVars(
  themeName: string | undefined,
  appearance: DocsAppearance,
): string {
  if (appearance !== "dark" || themeName === undefined || !isMarksOnlyTheme(themeName)) {
    return "";
  }
  const roles = MARKS_ONLY_DARK_SITE_ROLES;
  return [
    `--gg-ink:${roles.ink}`,
    `--gg-stripText:${roles.stripText}`,
    `--gg-axisText:${roles.axisText}`,
    `--gg-axisLine:${roles.axisLine}`,
    `--gg-tickColor:${roles.tickColor}`,
  ].join(";");
}
