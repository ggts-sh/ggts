/**
 * Core built-in themes: default/hrbr lineage plus the ggplot2-derived ports
 * (ggplot2/grey/gray, classic, bw, fivethirtyeight, economist, tufte,
 * linedraw, void). Assembled in order by theme-builtins.ts.
 */
import type { ThemeName } from "@ggts-sh/spec";
import { themed, type FoundationThemeTokens, type ThemeTokens } from "./theme-construct.js";

/** Shared ggplot2 complete-theme typography and tick geometry (ggplot2, bw, linedraw). */
const GGPLOT_TYPO: Partial<FoundationThemeTokens> = {
  fontSize: 11,
  axisTextSize: 12,
  fontWeight: 400,
  titleSize: 13.2,
  subtitleSize: 11,
  axisTitleSize: 11,
  captionSize: 8.8,
  stripSize: 8.8,
  tickWidth: 0.5,
  tickLength: 3.67,
  ticksX: true,
  ticksY: true,
};

/** Shared chrome-free foundation (void, sparkline, map, solid). */
export const VOID_THEME_CHROME: Readonly<Partial<FoundationThemeTokens>> =
  /* @__PURE__ */ Object.freeze({
    paper: "none",
    panel: "none",
    grid: "none",
    gridWidth: 0,
    gridX: false,
    gridY: false,
    axisLineX: false,
    axisLineY: false,
    ticksX: false,
    ticksY: false,
    labelsX: false,
    labelsY: false,
    showPanelBorder: false,
    tickLength: 0,
  });

/** Shared Economist ink and tick chrome (economist, economist_white). */
export const ECONOMIST_CHROME: Readonly<Partial<FoundationThemeTokens>> =
  /* @__PURE__ */ Object.freeze({
    ink: "#014d64",
    accent: "#ed111a",
    axisText: "#014d64",
    tickColor: "#6794a7",
    tickWidth: 0.5,
    tickLength: 4,
    gridWidth: 0.5,
    ticksX: true,
  });

/**
 * Grey-panel ggplot2 complete-theme tokens. Shared by registered names
 * `ggplot2`, `grey`, and `gray` (UK/US theme_grey / theme_gray aliases, #824).
 */
const GGPLOT2_GREY = /* @__PURE__ */ themed({
  ...GGPLOT_TYPO,
  ink: "#333333",
  panel: "#ebebeb",
  grid: "#ffffff",
  axisText: "#4d4d4d",
  tickColor: "#333333",
  gridWidth: 0.5,
});

const DEFAULT_HRBR = /* @__PURE__ */ themed({});

/**
 * Built-in themes for edition 2. The default deliberately follows
 * hrbrthemes' quiet hierarchy: real typography, hairline grids, and no heavy
 * axis frame. Named presets retain the structural contracts of their R
 * counterparts rather than acting as color aliases.
 */
export const CORE_BUILTIN_THEMES = /* @__PURE__ */ Object.freeze({
  default: DEFAULT_HRBR,
  hrbr: DEFAULT_HRBR,
  minimal: /* @__PURE__ */ themed({
    ink: "#333333",
    accent: "#4385be",
    grid: "#ebebeb",
    fontSize: 11,
    axisTextSize: 12,
    titleSize: 15,
    subtitleSize: 12,
    gridWidth: 0.5,
  }),
  light: /* @__PURE__ */ themed({
    ink: "#333333",
    grid: "#dedede",
    axisText: "#4d4d4d",
    axisLine: "#b3b3b3",
    tickColor: "#b3b3b3",
    fontSize: 11,
    axisTextSize: 12,
    titleSize: 15,
    subtitleSize: 12,
    axisLineWidth: 0.5,
    tickWidth: 0.25,
    tickLength: 3.67,
    gridWidth: 0.25,
    ticksX: true,
    ticksY: true,
    showPanelBorder: true,
  }),
  dark: /* @__PURE__ */ themed({
    ink: "#e6e8eb",
    paper: "#16181d",
    panel: "#16181d",
    accent: "#7ea1f0",
    grid: "#3b3f46",
    axisText: "#c6c9ce",
    axisLine: "#6b717b",
    tickColor: "#6b717b",
    tooltipPaper: "#22262d",
  }),
  ggplot2: GGPLOT2_GREY,
  grey: GGPLOT2_GREY,
  gray: GGPLOT2_GREY,
  classic: /* @__PURE__ */ themed({
    ink: "#000000",
    grid: "none",
    axisText: "#000000",
    axisLine: "#000000",
    tickColor: "#000000",
    fontSize: 11,
    axisTextSize: 12,
    fontWeight: 400,
    titleSize: 15,
    subtitleSize: 12,
    axisTitleSize: 11,
    axisLineWidth: 0.5,
    tickWidth: 0.5,
    tickLength: 3.67,
    gridWidth: 0,
    axisLineX: true,
    axisLineY: true,
    ticksX: true,
    ticksY: true,
    gridX: false,
    gridY: false,
  }),
  bw: /* @__PURE__ */ themed({
    ...GGPLOT_TYPO,
    ink: "#333333",
    paper: "#ffffff",
    panel: "#ffffff",
    grid: "#e5e5e5",
    axisText: "#4d4d4d",
    axisLine: "#333333",
    tickColor: "#333333",
    panelBorder: "#333333",
    axisLineWidth: 0.5,
    gridWidth: 0.5,
    panelBorderWidth: 0.5,
    axisLineX: false,
    axisLineY: false,
    showPanelBorder: true,
  }),
  few: /* @__PURE__ */ themed({
    ink: "#333333",
    accent: "#5da5da",
    grid: "none",
    axisText: "#4d4d4d",
    fontSize: 12,
    axisTextSize: 12,
    fontWeight: 400,
    titleSize: 14.4,
    subtitleSize: 12,
    axisTitleSize: 12,
    axisLine: "#4d4d4d",
    tickColor: "#4d4d4d",
    panelBorder: "#4d4d4d",
    axisLineWidth: 0.5,
    tickWidth: 0.5,
    tickLength: 3,
    gridWidth: 0,
    ticksX: true,
    ticksY: true,
    gridX: false,
    gridY: false,
    showPanelBorder: true,
  }),
  clean: /* @__PURE__ */ themed({
    accent: "#5da5da",
    grid: "#b3b3b3",
    stripFill: "#f0f2f4",
    axisLine: "#4d4d4d",
    tickColor: "#4d4d4d",
    axisLineWidth: 0.5,
    tickWidth: 0.5,
    tickLength: 3,
    gridWidth: 0.4,
    gridDasharray: "1.5 2.5",
    axisLineX: true,
    axisLineY: true,
    ticksX: true,
    ticksY: true,
    gridX: false,
  }),
  fivethirtyeight: /* @__PURE__ */ themed({
    ink: "#3c3c3c",
    paper: "#f0f0f0",
    panel: "#f0f0f0",
    accent: "#008fd5",
    grid: "#ffffff",
    axisText: "#3c3c3c",
    gridWidth: 0.5,
    tooltipPaper: "#ffffff",
    tooltipBorder: "#d0d0d0",
  }),
  economist: /* @__PURE__ */ themed({
    ...ECONOMIST_CHROME,
    paper: "#d5e4eb",
    panel: "#d5e4eb",
    grid: "#ffffff",
    tooltipPaper: "#eef5f8",
    tooltipBorder: "#6794a7",
  }),
  tufte: /* @__PURE__ */ themed({
    ink: "#111111",
    accent: "#111111",
    grid: "none",
    gridWidth: 0,
    gridX: false,
    gridY: false,
  }),
  linedraw: /* @__PURE__ */ themed({
    ...GGPLOT_TYPO,
    ink: "#000000",
    paper: "#ffffff",
    panel: "#ffffff",
    accent: "#000000",
    grid: "#000000",
    stripFill: "#000000",
    stripText: "#ffffff",
    axisText: "#000000",
    axisLine: "#000000",
    tickColor: "#000000",
    panelBorder: "#000000",
    gridWidth: 0.3,
    panelBorderWidth: 0.5,
    showPanelBorder: true,
  }),
  void: /* @__PURE__ */ themed(VOID_THEME_CHROME),
  sparkline: /* @__PURE__ */ themed({
    ...VOID_THEME_CHROME,
    compactLayout: true,
  }),
} satisfies Partial<Record<ThemeName, ThemeTokens>>);
