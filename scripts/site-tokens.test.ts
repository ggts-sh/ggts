/**
 * An SVG file and a chart theme cannot read the CSS tokens of the page, so they
 * hold a copy of the values. Each copy must equal its token.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { BENCHMARK_COLORS } from "../apps/docs/src/lib/benchmarks/charts.ts";
import { BRAND_MARK_AXES, BRAND_MARK_POINTS } from "../apps/docs/src/lib/brand-mark.ts";
import { MARKS_ONLY_DARK_SITE_ROLES } from "../apps/docs/src/lib/marks-only-theme-contrast.ts";
import { contrastRatio as rawContrastRatio } from "../packages/core/src/color-contrast.ts";
import { siteColor } from "./site-tokens.ts";

const ROOT = join(import.meta.dir, "..");
const TOKENS_CSS = readFileSync(join(ROOT, "apps/docs/src/styles/tokens.css"), "utf8");
const FAVICON_SVG = readFileSync(join(ROOT, "apps/docs/static/favicon.svg"), "utf8");

function contrastRatio(fg: string, bg: string): number {
  const ratio = rawContrastRatio(fg, bg);
  expect(ratio, `${fg} on ${bg}`).not.toBeNull();
  return ratio!;
}

function fontFaces(): string[] {
  return [...TOKENS_CSS.matchAll(/@font-face\s*\{[^}]*\}/g)].map((match) => match[0]);
}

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

    it(`the favicon uses the ${mode} tile, ink, and accent`, () => {
      const [light, dark] = FAVICON_SVG.split("prefers-color-scheme:dark");
      const styles = mode === "light" ? light : dark;
      expect(styles).toContain(`.tile{fill:${siteColor(mode, "paper")}}`);
      expect(styles).toContain(`.ink{fill:${siteColor(mode, "ink")}}`);
      expect(styles).toContain(`.accent{fill:${siteColor(mode, "accent")}}`);
      expect(FAVICON_SVG).toMatch(/<rect class="tile"[^>]*width="16" height="16"/);
    });

    it(`keeps distinct code paper and WCAG AA contrast in ${mode} mode`, () => {
      const paper = siteColor(mode, "paper");
      const card = siteColor(mode, "card");
      const wash = siteColor(mode, "wash");
      const codePaper = siteColor(mode, "code-paper");
      const ink = siteColor(mode, "ink");
      const muted = siteColor(mode, "muted");
      const accent = siteColor(mode, "accent");
      const onAccent = siteColor(mode, "on-accent");
      const controlLine = siteColor(mode, "control-line");

      expect(codePaper).not.toBe(card);
      expect(accent).toBe(mode === "light" ? "#0f6b7a" : "#5cc2d1");
      expect(contrastRatio(onAccent, accent)).toBeGreaterThanOrEqual(4.5);
      for (const surface of [paper, card, wash, codePaper]) {
        expect(contrastRatio(ink, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(muted, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(accent, surface)).toBeGreaterThanOrEqual(4.5);
      }
      for (const surface of [paper, card, wash]) {
        expect(contrastRatio(controlLine, surface)).toBeGreaterThanOrEqual(3);
      }
      for (const token of [
        "code-comment",
        "code-keyword",
        "code-string",
        "code-number",
        "code-title",
        "code-type",
      ]) {
        expect(contrastRatio(siteColor(mode, token), codePaper)).toBeGreaterThanOrEqual(5);
      }
    });
  }

  it("self-hosts Source Serif 4, Inter (normal + italic), IBM Plex Mono, and Roboto Condensed 300/400/700", () => {
    const faces = fontFaces();
    expect(TOKENS_CSS).not.toMatch(/https?:\/\//);
    const hasFace = (family: string, style: string, weight: RegExp) =>
      faces.some(
        (face) =>
          face.includes(`font-family: "${family}"`) &&
          face.includes(`font-style: ${style}`) &&
          weight.test(face),
      );

    expect(hasFace("Source Serif 4", "normal", /font-weight:\s*200 900/)).toBe(true);
    expect(hasFace("Source Serif 4", "italic", /font-weight:\s*200 900/)).toBe(true);
    expect(hasFace("Inter", "normal", /font-weight:\s*100 900/)).toBe(true);
    expect(hasFace("Inter", "italic", /font-weight:\s*100 900/)).toBe(true);
    expect(hasFace("IBM Plex Mono", "normal", /font-weight:\s*400/)).toBe(true);
    expect(hasFace("IBM Plex Mono", "normal", /font-weight:\s*600/)).toBe(true);
    expect(hasFace("Roboto Condensed", "normal", /font-weight:\s*300/)).toBe(true);
    expect(hasFace("Roboto Condensed", "normal", /font-weight:\s*400/)).toBe(true);
    expect(hasFace("Roboto Condensed", "normal", /font-weight:\s*700/)).toBe(true);
  });

  it("keeps architectural hairline radii within 0-2px", () => {
    expect(TOKENS_CSS).toMatch(/--site-radius:\s*[0-2]px;/);
    expect(TOKENS_CSS).toMatch(/--site-card-radius:\s*[0-2]px;/);
  });

  it("keeps equal inner axis clearance on the header brand mark", () => {
    const match = /^M(\d+) (\d+)h(\d+)v(\d+)h(\d+)v(\d+)H\1z$/.exec(BRAND_MARK_AXES);
    expect(match).not.toBeNull();
    const x0 = Number(match![1]);
    const y0 = Number(match![2]);
    const bar = Number(match![3]);
    const innerX = x0 + bar;
    const innerY = y0 + Number(match![4]);
    const first = BRAND_MARK_POINTS[0];
    expect(first.cx - first.r - innerX).toBe(innerY - (first.cy + first.r));
  });

  it("themes without paper use the dark ink on the dark page", () => {
    expect(MARKS_ONLY_DARK_SITE_ROLES).toMatchObject({
      ink: siteColor("dark", "ink"),
      axisText: siteColor("dark", "muted"),
    });
  });
});
