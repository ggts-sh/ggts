import type { ResolvedInspectMode } from "./interaction-types.js";

export type InspectGuideAxes = {
  readonly vertical: boolean;
  readonly horizontal: boolean;
  /**
   * Aesthetic axis each guide reads: a vertical guide tracks screen x, which
   * is the y aesthetic under coord flip.
   */
  readonly verticalAxis: "x" | "y";
  readonly horizontalAxis: "x" | "y";
};

/** Which screen-space crosshairs an inspect mode (or explicit crosshair) paints, and the axis each reads. */
export function inspectGuideAxes(
  mode: ResolvedInspectMode | "none",
  flipped: boolean,
): InspectGuideAxes {
  const axes = { verticalAxis: flipped ? "y" : "x", horizontalAxis: flipped ? "x" : "y" } as const;
  switch (mode) {
    case "exact":
    case "none":
      return { ...axes, vertical: false, horizontal: false };
    case "xy":
      return { ...axes, vertical: true, horizontal: true };
    case "x":
      return flipped
        ? { ...axes, vertical: false, horizontal: true }
        : { ...axes, vertical: true, horizontal: false };
    case "y":
      return flipped
        ? { ...axes, vertical: true, horizontal: false }
        : { ...axes, vertical: false, horizontal: true };
    default: {
      const unexpected: never = mode;
      throw new TypeError(`unexpected inspect mode ${String(unexpected)}`);
    }
  }
}

export type PlotThemeCssTokens = {
  readonly interactionInk: string | number;
  readonly interactionMuted: string | number;
  readonly focusRing: string | number;
  readonly crosshair: string | number;
  readonly selectionFill: string | number;
  readonly selectionStroke: string | number;
  readonly tooltipPaper: string | number;
  readonly tooltipInk: string | number;
  readonly tooltipBorder: string | number;
  readonly toolActive: string | number;
};

const THEME_ROLES = [
  "interactionInk",
  "interactionMuted",
  "focusRing",
  "crosshair",
  "selectionFill",
  "selectionStroke",
  "tooltipPaper",
  "tooltipInk",
  "tooltipBorder",
  "toolActive",
] as const satisfies readonly (keyof PlotThemeCssTokens)[];

/** Theme custom properties for framework-owned HTML and SVG chrome. */
export function themeTokensToCssVars(tokens: PlotThemeCssTokens): Record<string, string> {
  return Object.fromEntries(
    THEME_ROLES.map((role) => [`--gg-theme-${role}`, String(tokens[role])]),
  );
}

/** Stable role-order CSS custom property string for Svelte's style attribute. */
export function themeTokensToCss(tokens: PlotThemeCssTokens): string {
  return THEME_ROLES.map((role) => `--gg-theme-${role}:${tokens[role]}`).join(";");
}
