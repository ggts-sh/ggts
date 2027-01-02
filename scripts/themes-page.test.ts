import { describe, expect, it } from "bun:test";

import {
  CATEGORICAL_PALETTES,
  THEME_GROUPS,
  THEME_OPTIONS,
  VIRIDIS_COLORS,
} from "../apps/docs/src/lib/catalog/themes.ts";
import {
  paperOf,
  SPECIMEN_INK_OVERRIDES,
  SPECIMEN_TOOLTIP_INK_OVERRIDES,
  themeSpecimenChart,
} from "../apps/docs/src/lib/theme-specimens/comparison.ts";
import { themeSnippets } from "../apps/docs/src/lib/theme-specimens/snippets.ts";
import { themeCardSvg } from "../apps/docs/src/lib/theme-specimens/static-svg.ts";
import { contrastRatio } from "../packages/core/src/color-contrast.ts";
import { BUILTIN_THEMES } from "../packages/core/src/theme-builtins.ts";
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

  it("groups all 32 canonical themes into four visual classes with differentiators", () => {
    expect(THEME_GROUPS.map(({ label, themes }) => ({ label, themes }))).toEqual([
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
    ]);
    expect(THEME_GROUPS.flatMap(({ themes }) => themes).toSorted()).toEqual(
      THEME_OPTIONS.map(({ name }) => name).toSorted(),
    );
    const descriptions = THEME_OPTIONS.map(({ name, description }) => ({ name, description }));
    for (const { name, description } of descriptions) {
      expect(typeof description, name).toBe("string");
      expect(description.trim().length, name).toBeGreaterThan(15);
      expect(description, name).not.toContain("\n");
    }
    expect(new Set(descriptions.map(({ description }) => description)).size).toBe(32);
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

  it("resolves authentic panel grounds for paper: none themes and passes Solarized AA contrast", () => {
    expect(paperOf(themeCardSvg("solarized", "solarized"))).toBe("#fdf6e3");
    expect(paperOf(themeCardSvg("solarized_2", "solarized"))).toBe("#eee8d5");
    expect(paperOf(themeCardSvg("solarizeddark", "solarized"))).toBe("#002b36");
    expect(paperOf(themeCardSvg("solarized_2dark", "solarized"))).toBe("#073642");
    expect(paperOf(themeCardSvg("economist", "economist"))).toBe("#d5e4eb");
    for (const canvasFree of ["void", "map", "solid", "sparkline"] as const) {
      expect(paperOf(themeCardSvg(canvasFree, "colorblind")), canvasFree).toBe("#ffffff");
    }

    for (const name of ["solarized", "solarized_2", "solarizeddark", "solarized_2dark"] as const) {
      const ground = paperOf(themeCardSvg(name, "solarized"));
      const ink = SPECIMEN_INK_OVERRIDES[name];
      expect(ink, name).toBeDefined();
      expect(contrastRatio(ink!, ground)!, name).toBeGreaterThanOrEqual(4.5);

      const tooltipInk = SPECIMEN_TOOLTIP_INK_OVERRIDES[name] ?? BUILTIN_THEMES[name].tooltipInk;
      const tooltipPaper = BUILTIN_THEMES[name].tooltipPaper;
      expect(contrastRatio(tooltipInk, tooltipPaper)!, `${name} tooltip`).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it("renders a unique multi-feature specimen exercising accent, facets, axis titles, and caption", () => {
    const rendered = new Map<string, string>();
    for (const { name } of THEME_OPTIONS) {
      const svg = themeCardSvg(name, "colorblind");
      expect(themeSpecimenChart(name, "colorblind").facet, name).toBeDefined();
      expect(svg, name).toContain('class="gg-batch gg-areas"');
      expect(svg, name).toContain("var(--gg-accent");
      expect(svg, name).toContain('class="gg-strip"');
      expect(svg, name).toContain('class="gg-axis-title"');
      expect(svg, name).toContain('class="gg-caption"');
      expect(svg, name).toContain("Source: Playfair (1824)");
      const normalized = svg.replaceAll(`theme-${name}-`, "theme-");
      expect(rendered.has(normalized), `${name} duplicates ${rendered.get(normalized)}`).toBe(
        false,
      );
      rendered.set(normalized, name);
    }
    expect(rendered.size).toBe(32);
  });

  it("provides at least two distinct years per facet in workbench copy snippets", () => {
    const tsSnippet = themeSnippets("economist", "economist").find(
      (tab) => tab.label === "TypeScript",
    )!.code;
    for (const period of ["1770–1797", "1798–1824"]) {
      const years = new Set(
        [...tsSnippet.matchAll(new RegExp(`year: (\\d+)[^\\n]*period: "${period}"`, "g"))].map(
          (match) => match[1],
        ),
      );
      expect(years.size, period).toBeGreaterThanOrEqual(2);
    }
  });
});
