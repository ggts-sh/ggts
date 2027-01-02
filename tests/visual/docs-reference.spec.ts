/**
 * Verification for the upgraded /reference section (#2410):
 * - 30x30px dogfooded ggts mini-SVG pictograms on /reference and the 6 grammar pages
 * - Zero stale strings (v0.1, "planned for R1", ggsvelte, "also if")
 * - Local multi-manager CLI install tabs (bun, npm, pnpm) with 0px shift
 * - Copy for AI + same-origin HTTP 200 Markdown feeds on Reference routes
 * - Wide tables > 680px at 1440px desktop and 0px horizontal overflow at 375px mobile
 */
import { expect, test } from "@playwright/test";
import axe from "axe-core";

import { wcagViolations } from "./helpers/wcag";

const GRAMMAR_PAGES = [
  { path: "/reference", minPictograms: 6 },
  { path: "/reference/geoms", minPictograms: 49 },
  { path: "/reference/stats", minPictograms: 29 },
  { path: "/reference/positions", minPictograms: 7 },
  { path: "/reference/scales", minPictograms: 100 },
  { path: "/reference/facets", minPictograms: 2 },
  { path: "/reference/coords", minPictograms: 6 },
] as const;

const ALL_REFERENCE_SAMPLES = [
  "/reference",
  "/reference/geoms",
  "/reference/geoms/point",
  "/reference/stats",
  "/reference/stats/count",
  "/reference/positions",
  "/reference/positions/dodge",
  "/reference/scales",
  "/reference/scales/color_continuous",
  "/reference/guides",
  "/reference/guides/legend",
  "/reference/axes",
  "/reference/labels",
  "/reference/labs",
  "/reference/facets",
  "/reference/coords",
  "/reference/coords/flip",
  "/reference/themes",
  "/reference/palettes",
  "/reference/interactions",
  "/reference/cli",
  "/reference/schema",
] as const;

test("Reference index and grammar section pages display 30x30 dogfooded ggts pictograms", async ({
  page,
}) => {
  for (const { path, minPictograms } of GRAMMAR_PAGES) {
    await page.goto(path);
    const svgs = page.locator("main .ref-pictogram svg.gg-plot");
    const count = await svgs.count();
    expect(count, path).toBeGreaterThanOrEqual(minPictograms);
    const box = await svgs.first().boundingBox();
    expect(box?.width, `${path} width`).toBe(30);
    expect(box?.height, `${path} height`).toBe(30);
  }
});

test("Reference pages expose Copy for AI backed by HTTP 200 same-origin .md endpoints", async ({
  page,
  request,
}) => {
  for (const path of ALL_REFERENCE_SAMPLES) {
    await page.goto(path);
    const expectedMd = `${path}.md`;
    await expect(page.getByRole("button", { name: "Copy for AI" }), path).toBeVisible();
    const mdLink = page.locator(".copy-for-ai a");
    const mdHref = await mdLink.getAttribute("href");
    expect(new URL(mdHref!, page.url()).pathname, path).toBe(expectedMd);
    const altHref = await page
      .locator('link[rel="alternate"][type="text/markdown"]')
      .getAttribute("href");
    expect(new URL(altHref!, page.url()).pathname, path).toBe(expectedMd);
    const response = await request.get(expectedMd);
    expect(response.status(), expectedMd).toBe(200);
    expect(response.headers()["content-type"], expectedMd).toContain("text/markdown");
  }
});

test("CLI Reference renders local bun/npm/pnpm install tabs without global install or shift", async ({
  page,
}) => {
  await page.goto("/reference/cli");
  await expect(page.locator("main")).not.toContainText("npm install -g");
  const switchCode = page.locator("main .switch-code").first();
  const panels = switchCode.locator(".switch-code-panels");
  const height = (await panels.boundingBox())!.height;
  for (const [label, expected] of [
    ["bun", "bun add --dev --exact @ggts-sh/cli @ggts-sh/skill"],
    ["npm", "npm install --save-dev --save-exact @ggts-sh/cli @ggts-sh/skill"],
    ["pnpm", "pnpm add --save-dev --save-exact @ggts-sh/cli @ggts-sh/skill"],
  ] as const) {
    const radio = switchCode.getByRole("radio", { name: label, exact: true });
    await radio.check({ force: true });
    await expect(radio).toBeChecked();
    await expect(switchCode).toContainText(expected);
    expect((await panels.boundingBox())!.height).toBe(height);
  }
});

test("Reference routes pass stale-copy checks, desktop wide-table width, and mobile overflow", async ({
  page,
}) => {
  for (const path of ALL_REFERENCE_SAMPLES) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    const text = await page.locator("main").innerText();
    expect(text, path).not.toMatch(/\bv0\.1\b|planned for R1|\bggsvelte\b|\balso if\b/i);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(overflow, `${path} mobile overflow`).toBe(true);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["/reference/themes", "/reference/palettes", "/reference/facets"]) {
    await page.goto(path);
    const width = (await page.locator("main table").first().boundingBox())!.width;
    expect(width, path).toBeGreaterThan(680);
  }
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
] as const) {
  for (const theme of ["light", "dark"] as const) {
    test(`upgraded Reference pages have zero WCAG AA violations and zero overflow at ${String(viewport.width)}px in ${theme} mode`, async ({
      page,
    }) => {
      await page.addInitScript({ content: axe.source });
      await page.setViewportSize(viewport);
      for (const path of [
        "/reference",
        "/reference/geoms",
        "/reference/stats",
        "/reference/positions",
        "/reference/scales",
        "/reference/facets",
        "/reference/coords",
        "/reference/cli",
      ]) {
        await page.goto(`${path}?theme=${theme}`);
        const violations = await wcagViolations(page);
        expect(
          violations,
          `${path} (${theme} ${String(viewport.width)}): ${JSON.stringify(violations, null, 2)}`,
        ).toEqual([]);
        const noOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        );
        expect(noOverflow, `${path} (${theme} ${String(viewport.width)}) overflow`).toBe(true);
      }
    });
  }
}
