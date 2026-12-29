/**
 * Theme resolution and CSS var helper. No named-theme catalog import.
 */
import type { ThemeName, ThemeSpec } from "@ggts-sh/spec";
import { THEME_NAMES } from "@ggts-sh/spec";

import { themed, type FoundationThemeTokens, type ThemeTokens } from "./theme-construct.js";

export type { ThemeTokens } from "./theme-construct.js";

/** Thrown for unknown theme names (tier-1 error per the plan). */
export class UnknownThemeError extends Error {
  readonly theme: string;

  constructor(theme: string) {
    super(
      `Unknown theme "${theme}". Registered themes: ${THEME_NAMES.join(", ")}. ` +
        "Pass a registered name or a theme object ({ name?, ink?, paper?, accent?, grid? }).",
    );
    this.name = "UnknownThemeError";
    this.theme = theme;
  }
}

type FoundationKey = Exclude<keyof FoundationThemeTokens, "compactLayout">;

/** All ThemeSpec foundation keys copied from base tokens and merged with ThemeSpec overrides. */
const FOUNDATION_KEYS = [
  "ink",
  "paper",
  "accent",
  "grid",
  "panel",
  "axisText",
  "axisLine",
  "tickColor",
  "panelBorder",
  "fontFamily",
  "fontSize",
  "axisTextSize",
  "fontWeight",
  "titleSize",
  "titleWeight",
  "subtitleSize",
  "subtitleWeight",
  "titlePosition",
  "captionPosition",
  "captionAlign",
  "axisTitleSize",
  "axisTitleWeight",
  "guideTitleSize",
  "yTitlePosition",
  "legendTitlePosition",
  "legendKeySize",
  "legendKeyGap",
  "legendRowGap",
  "guideBlockGap",
  "colorbarThickness",
  "colorbarLengthMin",
  "captionSize",
  "stripSize",
  "stripWeight",
  "axisLineWidth",
  "tickWidth",
  "tickLength",
  "gridWidth",
  "panelBorderWidth",
  "gridDasharray",
  "axisLineX",
  "axisLineY",
  "ticksX",
  "ticksY",
  "labelsX",
  "labelsY",
  "gridX",
  "gridY",
  "showPanelBorder",
] as const satisfies readonly (FoundationKey & keyof ThemeSpec)[];

/** Evaluates to `never` at compile time if a `FoundationKey` is omitted from `FOUNDATION_KEYS`. */
type FoundationBag =
  Exclude<FoundationKey, (typeof FOUNDATION_KEYS)[number]> extends never
    ? Partial<FoundationThemeTokens> & { letterboxFill?: string }
    : never;

function foundationFromTokens(t: ThemeTokens): FoundationBag {
  const out: Record<string, unknown> = { letterboxFill: t.letterboxFill };
  for (const key of FOUNDATION_KEYS) {
    const value = t[key];
    if (value !== undefined) out[key] = value;
  }
  if (t.compactLayout !== undefined) out["compactLayout"] = t.compactLayout;
  return out;
}

function mergeFoundation(theme: ThemeSpec, base: ThemeTokens): FoundationBag {
  const out: Record<string, unknown> = {};
  for (const key of FOUNDATION_KEYS) {
    const value = theme[key] ?? base[key];
    if (value !== undefined) out[key] = value;
  }
  // Omit letterboxFill when not explicitly overridden so changing `paper` re-derives it.
  if (theme.letterboxFill !== undefined) out["letterboxFill"] = theme.letterboxFill;
  if (base.compactLayout !== undefined) out["compactLayout"] = base.compactLayout;
  return out;
}

function pickDerivedRole(
  explicit: string | undefined,
  baseRole: string,
  rederived: string,
  pureBaseRole: string,
): string {
  if (explicit !== undefined) return explicit;
  if (baseRole !== pureBaseRole) return baseRole;
  return rederived;
}

export type ThemeTable = Readonly<Partial<Record<ThemeName, ThemeTokens>>>;

/**
 * Resolve a spec theme (name or object override) against a provided table.
 * Missing names throw. Callers that want the full catalog pass BUILTIN_THEMES.
 */
export function resolveTheme(
  theme: ThemeName | ThemeSpec | undefined,
  builtins: ThemeTable,
): ThemeTokens {
  if (theme === undefined) {
    const tokens = builtins.default;
    if (tokens === undefined) throw new UnknownThemeError("default");
    return tokens;
  }
  if (typeof theme === "string") {
    const tokens = builtins[theme];
    if (tokens === undefined) throw new UnknownThemeError(theme);
    return tokens;
  }
  const base = resolveTheme(theme.name, builtins);
  const resolved = themed(mergeFoundation(theme, base));
  const pureFromBase = themed(foundationFromTokens(base));
  const stripTextPinned = base.stripText !== pureFromBase.stripText;
  // Only the web default derives subtitles from axisText; legacy themes use ink.
  const subtitleDefaultsToAxisText =
    base.subtitleColor === base.axisText && base.subtitleColor !== base.ink;
  return {
    ...resolved,
    stripFill:
      theme.stripFill ??
      (stripTextPinned
        ? base.stripFill
        : pickDerivedRole(undefined, base.stripFill, resolved.stripFill, pureFromBase.stripFill)),
    stripText: pickDerivedRole(
      theme.stripText,
      base.stripText,
      resolved.stripText,
      pureFromBase.stripText,
    ),
    subtitleColor:
      theme.subtitleColor ??
      (subtitleDefaultsToAxisText
        ? resolved.axisText
        : pickDerivedRole(
            undefined,
            base.subtitleColor,
            resolved.subtitleColor,
            pureFromBase.subtitleColor,
          )),
    interactionInk: theme.interactionInk ?? resolved.interactionInk,
    interactionMuted: theme.interactionMuted ?? resolved.interactionMuted,
    focusRing: theme.focusRing ?? resolved.focusRing,
    crosshair: theme.crosshair ?? resolved.crosshair,
    selectionFill: theme.selectionFill ?? resolved.selectionFill,
    selectionStroke: theme.selectionStroke ?? resolved.selectionStroke,
    tooltipPaper: pickDerivedRole(
      theme.tooltipPaper,
      base.tooltipPaper,
      resolved.tooltipPaper,
      pureFromBase.tooltipPaper,
    ),
    tooltipInk: pickDerivedRole(
      theme.tooltipInk,
      base.tooltipInk,
      resolved.tooltipInk,
      pureFromBase.tooltipInk,
    ),
    tooltipBorder: pickDerivedRole(
      theme.tooltipBorder,
      base.tooltipBorder,
      resolved.tooltipBorder,
      pureFromBase.tooltipBorder,
    ),
    toolActive: theme.toolActive ?? resolved.toolActive,
  };
}

export type ThemeColorRole =
  | "ink"
  | "paper"
  | "accent"
  | "grid"
  | "panel"
  | "letterboxFill"
  | "axisText"
  | "subtitleColor"
  | "axisLine"
  | "tickColor"
  | "panelBorder"
  | "stripFill"
  | "stripText"
  | "interactionInk"
  | "focusRing"
  | "crosshair"
  | "selectionFill"
  | "selectionStroke"
  | "tooltipPaper"
  | "tooltipInk"
  | "tooltipBorder"
  | "toolActive";

export type ThemeRole = ThemeColorRole | "interactionMuted";

export function themeVar(role: ThemeRole, tokens: ThemeTokens): string {
  return `var(--gg-${role}, ${tokens[role]})`;
}
