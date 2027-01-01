import { describe, expect, it } from "bun:test";

import {
  CATEGORICAL_PALETTES,
  THEME_GROUPS,
  THEME_OPTIONS,
  VIRIDIS_COLORS,
} from "../apps/docs/src/lib/catalog/themes.ts";
import { colorBehaviorEvidence } from "./color-evidence.ts";

describe("themes catalog", () => {
  it("projects every public theme and categorical palette without docs-owned colors", () => {
    // grey/gray alias ggplot2 (#824) — one picker row (ggplot2), not three.
    expect(THEME_OPTIONS.map(({ name, scheme }) => ({ name, scheme }))).toEqual([
      { name: "default", scheme: "observable10" },
      { name: "light", scheme: "observable10" },
      { name: "dark", scheme: "flexoki" },
      { name: "minimal", scheme: "colorblind" },
      { name: "ggplot2", scheme: "observable10" },
      { name: "classic", scheme: "colorblind" },
      { name: "bw", scheme: "colorblind" },
      { name: "hrbr", scheme: "ipsum" },
      { name: "few", scheme: "few" },
      { name: "clean", scheme: "flexoki" },
      { name: "fivethirtyeight", scheme: "fivethirtyeight" },
      { name: "economist", scheme: "economist" },
      { name: "tufte", scheme: "colorblind" },
      { name: "linedraw", scheme: "colorblind" },
      { name: "void", scheme: "colorblind" },
      { name: "sparkline", scheme: "colorblind" },
      { name: "stata", scheme: "stata" },
      { name: "stata_s1color", scheme: "stata" },
      { name: "solarized", scheme: "solarized" },
      { name: "solarizeddark", scheme: "solarized" },
      { name: "economist_white", scheme: "economist" },
      { name: "solarized_2", scheme: "solarized" },
      { name: "solarized_2dark", scheme: "solarized" },
      { name: "wsj", scheme: "wsj" },
      { name: "hc", scheme: "observable10" },
      { name: "hcdark", scheme: "flexoki" },
      { name: "pander", scheme: "pander" },
      { name: "base", scheme: "observable10" },
      { name: "igray", scheme: "observable10" },
      { name: "map", scheme: "colorblind" },
      { name: "solid", scheme: "colorblind" },
      { name: "test", scheme: "colorblind" },
    ]);
    expect(THEME_OPTIONS.map((theme) => theme.name)).not.toContain("grey");
    expect(THEME_OPTIONS.map((theme) => theme.name)).not.toContain("gray");
    expect(THEME_OPTIONS.map((theme) => theme.name)).not.toContain("gdocs");

    const byName = new Map(CATEGORICAL_PALETTES.map((p) => [p.name, p]));
    for (const name of ["observable10", "stata", "pander", "Dark2", "hue"] as const) {
      expect(byName.get(name), name).toBeDefined();
    }
    // Removed schemes must not reappear.
    const paletteNames = new Set(CATEGORICAL_PALETTES.map((p) => p.name as string));
    for (const name of [
      "stata_s1color",
      "stata_s1rcolor",
      "stata_mono",
      "hc",
      "hc_dark",
      "calc",
      "excel",
      "excel_fill",
      "excel_new",
      "gdocs",
      "Accent",
      "Paired",
      "grey",
      "gray",
      "tableau_green_orange_teal",
      "tableau_red_blue_brown",
      "tableau_purple_pink_gray",
      "tableau10",
      "tableau_summer",
      "tableau_winter",
      "tableau_miller_stone",
      "tableau_superfishel_stone",
      "tableau_nuriel_stone",
    ]) {
      expect(paletteNames.has(name), name).toBe(false);
    }
    expect(byName.get("stata")!.colors).toHaveLength(15);
    // Registry size is owned by schema-names; keep a lower bound so shrinks fail.
    expect(CATEGORICAL_PALETTES.length).toBeGreaterThanOrEqual(22);
    expect(CATEGORICAL_PALETTES.map((palette) => palette.name)).not.toContain("gray");

    expect(VIRIDIS_COLORS).toEqual([
      "#440154",
      "#482878",
      "#3e4989",
      "#31688e",
      "#26828e",
      "#1f9e89",
      "#35b779",
      "#6ece58",
      "#b5de2b",
      "#fde725",
    ]);
  });

  it("each theme is in one group of the Themes page", () => {
    expect(THEME_GROUPS.flatMap(({ themes }) => themes).toSorted()).toEqual(
      THEME_OPTIONS.map(({ name }) => name).toSorted(),
    );
  });

  it("reports incompatible schemes and palette exhaustion through public boundaries", () => {
    expect(colorBehaviorEvidence()).toEqual({
      incompatible: {
        code: "scale-scheme-type",
        path: "/scales/color/scheme",
        message: 'The categorical scheme "ipsum" cannot be used with a sequential color scale.',
        fix: 'Use "viridis" or provide a sequential range of #rgb/#rrggbb stops.',
      },
      cycle: {
        code: "palette-exhausted",
        message:
          "More than 2 discrete values; cycling the palette. Consider an explicit domain or a larger range. (Warned once.)",
      },
      error: {
        code: "palette-exhausted",
        path: "/scales/color",
        message:
          "Palette exhausted: 3 discrete values but range has only 2 entries and onExhaust is 'error'. Provide a larger range or an explicit domain.",
      },
    });
  });
});
