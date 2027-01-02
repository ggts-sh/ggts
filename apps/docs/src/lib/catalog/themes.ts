import type { ThemeName } from "@ggts-sh/spec";

import { CATEGORICAL_SCHEMES, VIRIDIS_RAMP_10 } from "./palette-tables.js";

/**
 * Docs-local mirror of package aliases (grey/gray → ggplot2). Kept as a plain
 * object so this module never value-imports `@ggts-sh/spec` / TypeBox — that
 * barrel lands in the chart mega-chunk and was modulepreloaded on /themes.
 */
const THEME_NAME_ALIASES = {
  grey: "ggplot2",
  gray: "ggplot2",
} as const satisfies Partial<Record<ThemeName, ThemeName>>;

/** Canonical picker themes — grey/gray alias ggplot2 and stay out of the list. */
type ThemeOptionName = Exclude<ThemeName, keyof typeof THEME_NAME_ALIASES>;

/** No scheme-name display aliases remain after the grey/gray scheme purge. */
const CATEGORICAL_SCHEME_DISPLAY_ALIASES = {} as const satisfies Partial<
  Record<keyof typeof CATEGORICAL_SCHEMES, keyof typeof CATEGORICAL_SCHEMES>
>;

type PaletteOptionName = Exclude<
  keyof typeof CATEGORICAL_SCHEMES,
  keyof typeof CATEGORICAL_SCHEME_DISPLAY_ALIASES
>;

const THEME_LABELS = {
  default: "Default",
  light: "Light",
  dark: "Dark",
  minimal: "Minimal",
  ggplot2: "ggplot2",
  classic: "Classic",
  bw: "B&W",
  hrbr: "HRBR",
  few: "Few",
  clean: "Clean",
  fivethirtyeight: "FiveThirtyEight",
  economist: "Economist",
  tufte: "Tufte",
  linedraw: "Linedraw",
  void: "Void",
  sparkline: "Sparkline",
  stata: "Stata",
  stata_s1color: "Stata S1 Color",
  solarized: "Solarized",
  solarizeddark: "Solarized Dark",
  economist_white: "Economist White",
  solarized_2: "Solarized 2",
  solarized_2dark: "Solarized 2 Dark",
  wsj: "WSJ",
  hc: "Highcharts",
  hcdark: "Highcharts Dark",
  pander: "Pander",
  base: "Base",
  igray: "Inverse Gray",
  map: "Map",
  solid: "Solid",
  test: "Test",
} as const satisfies Record<ThemeOptionName, string>;

const PALETTE_LABELS = {
  observable10: "Observable 10",
  ipsum: "Ipsum",
  flexoki: "Flexoki",
  colorblind: "Colorblind",
  stata: "Stata",
  economist: "Economist",
  solarized: "Solarized",
  few: "Few",
  few_light: "Few Light",
  few_dark: "Few Dark",
  fivethirtyeight: "FiveThirtyEight",
  ptol: "Paul Tol",
  canva: "Canva",
  wsj: "WSJ",
  wsj_rgby: "WSJ R/G/B/Y",
  wsj_red_green: "WSJ Red/Green",
  wsj_black_green: "WSJ Black/Green",
  wsj_dem_rep: "WSJ Dem/Rep",
  tableau20: "Tableau 20",
  tableau_colorblind: "Tableau Color Blind",
  tableau_seattle_grays: "Seattle Grays",
  tableau_jewel_bright: "Jewel Bright",
  tableau_hue_circle: "Hue Circle",
  pander: "Pander",
  hue: "Hue",
  // ColorBrewer qualitative (#825) — keep the upstream palette names.
  Dark2: "Dark2",
  // Crameri categorical *S (v8.0.1) — keep the official names.
  actonS: "actonS",
  bamakoS: "bamakoS",
  batlowS: "batlowS",
  batlowWS: "batlowWS",
  batlowKS: "batlowKS",
  bilbaoS: "bilbaoS",
  budaS: "budaS",
  davosS: "davosS",
  devonS: "devonS",
  glasgowS: "glasgowS",
  grayCS: "grayCS",
  hawaiiS: "hawaiiS",
  imolaS: "imolaS",
  lajollaS: "lajollaS",
  lapazS: "lapazS",
  lipariS: "lipariS",
  naviaS: "naviaS",
  nuukS: "nuukS",
  osloS: "osloS",
  tokyoS: "tokyoS",
  turkuS: "turkuS",
} as const satisfies Record<PaletteOptionName, string>;

/** Categorical scheme paired with each theme demo so paper + marks read as a set. */
const THEME_DEMO_SCHEMES = {
  default: "observable10",
  light: "observable10",
  dark: "flexoki",
  minimal: "colorblind",
  ggplot2: "observable10",
  classic: "colorblind",
  bw: "colorblind",
  hrbr: "ipsum",
  few: "few",
  clean: "flexoki",
  fivethirtyeight: "fivethirtyeight",
  economist: "economist",
  tufte: "colorblind",
  linedraw: "colorblind",
  void: "colorblind",
  sparkline: "colorblind",
  stata: "stata",
  // Chart themes whose matching scheme names were removed still need a
  // specimen palette; pair them with a close remaining scheme.
  stata_s1color: "stata",
  solarized: "solarized",
  solarizeddark: "solarized",
  economist_white: "economist",
  solarized_2: "solarized",
  solarized_2dark: "solarized",
  wsj: "wsj",
  hc: "observable10",
  hcdark: "flexoki",
  pander: "pander",
  base: "observable10",
  igray: "observable10",
  map: "colorblind",
  solid: "colorblind",
  test: "colorblind",
} as const satisfies Record<ThemeOptionName, keyof typeof CATEGORICAL_SCHEMES>;

const THEME_DESCRIPTIONS = {
  economist: "Blue-grey #d5e4eb ground, white grid, red accent, x-axis ticks only.",
  economist_white: "Grey #ebebeb paper framing a white panel, grey grid, red accent.",
  fivethirtyeight: "Light grey #f0f0f0 ground, white grid, blue accent, white tooltip card.",
  wsj: "Parchment #f8f2e4 ground, Arial type, dotted horizontal grid, x-axis rule.",
  hrbr: "White ground, solid #cccccc x/y grid, no panel border, right caption.",
  tufte: "Gridless white ground, #111111 ink and accent, unboxed facet strips.",
  few: "Gridless white panel with a #4d4d4d border and 3px ticks.",
  clean: "Dotted horizontal grid, #4d4d4d axis rules, light grey facet strips.",
  hc: "White ground, horizontal #d8d8d8 grid, #7cb5ec accent, 9.6px axis text.",
  default: "Web-native system sans, dashed horizontal grid, x-axis rule, left caption.",
  minimal: "White ground, faint #ebebeb grid, no axis lines, no ticks, no border.",
  light: "White ground with a hairline panel border, fine grid, and thin ticks.",
  classic: "Gridless white ground, black L-axes, black ticks, unboxed strips.",
  bw: "White panel inside a #333333 border with #e5e5e5 grid and ticks.",
  linedraw: "White panel with thin black grid, black border, and inverted black strips.",
  ggplot2: "Grey #ebebeb panel, white grid, white strips, 3.67px ticks.",
  igray: "Grey #e5e5e5 paper around a white panel with matching grey grid.",
  base: "Large 16px type, gridless bordered panel, 8px ticks, black accent.",
  pander: "White ground, dashed 0.25px #bebebe grid, black axis text, #56b4e9 accent.",
  stata: "Pale blue-grey #eaf2f3 paper, white panel, black L-axes, navy accent.",
  stata_s1color: "White ground, bordered panel, black L-axes, horizontal grid, green accent.",
  dark: "Charcoal #16181d ground, muted #3b3f46 grid, soft blue accent.",
  hcdark: "Dark #2a2a2b ground, horizontal #707073 grid, teal accent, #353538 strips.",
  solarized: "Warm cream #fdf6e3 panel, transparent paper, #93a1a1 border, #268bd2 accent.",
  solarized_2: "Sand #eee8d5 panel, transparent paper, no panel border, #268bd2 accent.",
  solarizeddark: "Deep teal #002b36 panel, transparent paper, #586e75 border, #268bd2 accent.",
  solarized_2dark: "Slate teal #073642 panel, transparent paper, no panel border, #268bd2 accent.",
  void: "Transparent paper and panel with no axis lines, ticks, tick labels, or grid.",
  map: "Void chrome with 9px base, axis text, and axis title size.",
  solid: "Void chrome with 12px base type.",
  sparkline: "Void chrome with collapsed hidden-label margins.",
  test: "Helvetica type, black border, axes, ticks, and #cccccc grid for tests.",
} as const satisfies Record<ThemeOptionName, string>;

/**
 * Picker/specimen themes only. Built from THEME_LABELS (not THEME_NAMES from
 * `@ggts-sh/spec`) so the client never loads the TypeBox schema graph.
 */
export const THEME_OPTIONS = (Object.keys(THEME_LABELS) as ThemeOptionName[]).map((name) => ({
  name,
  label: THEME_LABELS[name],
  scheme: THEME_DEMO_SCHEMES[name],
  description: THEME_DESCRIPTIONS[name],
}));

/** The sections of the Themes page. Each theme is in one of them. */
export const THEME_GROUPS: readonly { label: string; themes: readonly ThemeOptionName[] }[] = [
  {
    label: "Editorial and Publication",
    themes: [
      "economist",
      "economist_white",
      "fivethirtyeight",
      "wsj",
      "hrbr",
      "tufte",
      "few",
      "clean",
      "hc",
    ],
  },
  {
    label: "Minimal and Structural",
    themes: [
      "default",
      "minimal",
      "light",
      "classic",
      "bw",
      "linedraw",
      "ggplot2",
      "igray",
      "base",
      "pander",
      "stata",
      "stata_s1color",
    ],
  },
  {
    label: "Dark and Tinted",
    themes: ["dark", "hcdark", "solarized", "solarized_2", "solarizeddark", "solarized_2dark"],
  },
  {
    label: "Utility and Canvas-free",
    themes: ["void", "map", "solid", "sparkline", "test"],
  },
];

/** Picker/specimen palettes only — API still accepts gray via the same GREY_PALETTE_10. */
export const CATEGORICAL_PALETTES = (
  Object.keys(CATEGORICAL_SCHEMES) as (keyof typeof CATEGORICAL_SCHEMES)[]
)
  .filter((name): name is PaletteOptionName => !(name in CATEGORICAL_SCHEME_DISPLAY_ALIASES))
  .map((name) => {
    const colors = CATEGORICAL_SCHEMES[name];
    return {
      name,
      label: PALETTE_LABELS[name],
      colors,
    };
  });

/** Viridis reference colors — consumed by scripts/themes-page.test.ts. */
export const VIRIDIS_COLORS = VIRIDIS_RAMP_10;
