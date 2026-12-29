/**
 * ggthemes-derived built-in themes: the Stata schemes, Solarized family, and
 * Economist white variant. Assembled in order by theme-builtins.ts.
 */
import type { ThemeName } from "@ggts-sh/spec";
import { ECONOMIST_CHROME } from "./theme-builtins-core.js";
import { themed, type FoundationThemeTokens, type ThemeTokens } from "./theme-construct.js";

const STATA_BASE: Partial<FoundationThemeTokens> = {
  ink: "#000000",
  panel: "#ffffff",
  axisText: "#000000",
  axisLine: "#000000",
  tickColor: "#000000",
  fontSize: 11,
  axisTextSize: 10,
  fontWeight: 400,
  titleSize: 14,
  subtitleSize: 11,
  axisTitleSize: 10,
  captionSize: 8,
  stripSize: 12,
  axisLineWidth: 0.5,
  tickWidth: 0.5,
  tickLength: 4,
  gridWidth: 0.5,
  axisLineX: true,
  axisLineY: true,
  ticksX: true,
  ticksY: true,
  gridX: false,
};

const SOLARIZED_BASE: Partial<FoundationThemeTokens> = {
  paper: "none",
  accent: "#268bd2",
  fontSize: 12,
  axisTextSize: 12,
  fontWeight: 400,
  titleSize: 14.4,
  subtitleSize: 12,
  axisTitleSize: 12,
  tickWidth: 0.5,
  tickLength: 3.67,
  gridWidth: 0.5,
  ticksX: true,
  ticksY: true,
};

const SOLARIZED_FRAME: Partial<FoundationThemeTokens> = {
  ...SOLARIZED_BASE,
  axisLineWidth: 0.5,
  panelBorderWidth: 0.5,
  axisLineX: false,
  axisLineY: false,
  showPanelBorder: true,
};

function solarizedColors(ink: string, framed: boolean): Partial<FoundationThemeTokens> {
  return framed
    ? { ink, axisText: ink, axisLine: ink, tickColor: ink, panelBorder: ink }
    : { ink, axisText: ink, tickColor: ink };
}

export const SOLARIZED_BUILTIN_THEMES = /* @__PURE__ */ Object.freeze({
  stata: /* @__PURE__ */ themed({
    ...STATA_BASE,
    paper: "#eaf2f3",
    accent: "#1a476f",
    grid: "#eaf2f3",
  }),
  stata_s1color: /* @__PURE__ */ themed({
    ...STATA_BASE,
    paper: "#ffffff",
    accent: "#006000",
    grid: "#e0e0e0",
    panelBorder: "#000000",
    panelBorderWidth: 0.5,
    showPanelBorder: true,
  }),
  solarized: /* @__PURE__ */ themed({
    ...SOLARIZED_FRAME,
    .../* @__PURE__ */ solarizedColors("#93a1a1", true),
    panel: "#fdf6e3",
    grid: "#eee8d5",
    tooltipPaper: "#eee8d5",
    tooltipInk: "#586e75",
    tooltipBorder: "#93a1a1",
    stripFill: "#eee8d5",
    stripText: "#073642",
  }),
  solarizeddark: /* @__PURE__ */ themed({
    ...SOLARIZED_FRAME,
    .../* @__PURE__ */ solarizedColors("#586e75", true),
    panel: "#002b36",
    grid: "#073642",
    tooltipPaper: "#073642",
    tooltipInk: "#93a1a1",
    tooltipBorder: "#586e75",
    stripFill: "#073642",
    stripText: "#eee8d5",
  }),
  economist_white: /* @__PURE__ */ themed({
    ...ECONOMIST_CHROME,
    paper: "#ebebeb",
    panel: "#ffffff",
    grid: "#c9c9c9",
    stripFill: "#e4e8ea",
  }),
  solarized_2: /* @__PURE__ */ themed({
    ...SOLARIZED_BASE,
    .../* @__PURE__ */ solarizedColors("#93a1a1", false),
    panel: "#eee8d5",
    grid: "#fdf6e3",
    tooltipPaper: "#fdf6e3",
    tooltipInk: "#586e75",
    tooltipBorder: "#93a1a1",
    stripFill: "#fdf6e3",
    stripText: "#586e75",
  }),
  solarized_2dark: /* @__PURE__ */ themed({
    ...SOLARIZED_BASE,
    .../* @__PURE__ */ solarizedColors("#586e75", false),
    panel: "#073642",
    grid: "#002b36",
    tooltipPaper: "#002b36",
    tooltipInk: "#93a1a1",
    tooltipBorder: "#586e75",
    stripFill: "#002b36",
    stripText: "#93a1a1",
  }),
} satisfies Partial<Record<ThemeName, ThemeTokens>>);
