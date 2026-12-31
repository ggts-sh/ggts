/**
 * An SVG file and a chart theme cannot read the CSS tokens of the page, so they
 * hold a copy of the values. Each copy must equal its token.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { BENCHMARK_COLORS } from "../apps/docs/src/lib/benchmarks/charts.ts";
import { MARKS_ONLY_DARK_SITE_ROLES } from "../apps/docs/src/lib/marks-only-theme-contrast.ts";
import { siteColor } from "./site-tokens.ts";

describe("copies of the site colors", () => {
  for (const mode of ["light", "dark"] as const) {
    it(`benchmark charts use the ${mode} site colors`, () => {
      expect(BENCHMARK_COLORS[mode]).toMatchObject({
        paper: siteColor(mode, "card"),
        frame: siteColor(mode, "line"),
        ink: siteColor(mode, "ink"),
        mutedInk: siteColor(mode, "muted"),
        subject: siteColor(mode, "accent"),
      });
    });

    it(`the favicon uses the ${mode} ink and accent`, () => {
      const svg = readFileSync(
        join(import.meta.dir, "..", "apps", "docs", "static", "favicon.svg"),
        "utf8",
      );
      const [light, dark] = svg.split("prefers-color-scheme:dark");
      const styles = mode === "light" ? light : dark;
      expect(styles).toContain(`.ink{fill:${siteColor(mode, "ink")}}`);
      expect(styles).toContain(`.accent{fill:${siteColor(mode, "accent")}}`);
    });
  }

  it("themes without paper use the dark ink on the dark page", () => {
    expect(MARKS_ONLY_DARK_SITE_ROLES).toMatchObject({
      ink: siteColor("dark", "ink"),
      axisText: siteColor("dark", "muted"),
    });
  });
});
