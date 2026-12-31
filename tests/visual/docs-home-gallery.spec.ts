import { expect, test } from "@playwright/test";

import {
  GALLERY_FILTER_JOURNEY_CATEGORY,
  GALLERY_FILTER_JOURNEY_QUERY,
} from "../fixtures/gallery-filter-journey";
import { waitForHydration } from "./helpers/hydration";

for (const [route, name] of [
  ["/", "Load interactive chart: Kyoto cherry blossoms"],
  ["/examples/interactions/inspection", "Load interactive chart"],
] as const) {
  test(`${route} chart load waits for page hydration`, async ({ page }) => {
    let releaseBootstrap!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      releaseBootstrap = resolve;
    });
    await page.route("**/_app/immutable/entry/*.js", async (request) => {
      await bootstrap;
      await request.continue();
    });
    await page.goto(route, { waitUntil: "commit" });
    const button = page.getByRole("button", { name });
    try {
      await expect(button).toBeDisabled();
    } finally {
      releaseBootstrap();
    }
    // waitForHydration relies on this marker being absent from the served HTML.
    expect(await (await page.request.get(route)).text()).not.toContain("svelte-announcer");
    await waitForHydration(page);
    await expect(button).toBeEnabled();
    await button.click();
    await expect(page.locator('.gg-plot-root[data-gg-ready="true"]')).toHaveCount(1, {
      timeout: 60_000,
    });
  });
}

test("gallery exposes every generated preview exactly once", async ({ page }) => {
  await page.goto("/examples");
  // One meta.json per example under examples/ (grows when new specimens land).
  // Total previews − 3 interaction expositions; includes line/function (#797),
  // label/basic (#792), hex/basic (#800), bin2d/basic (#799),
  // polygon/regions (#807), boxplot/violin (#798), point/count (#795),
  // interval-family identity specimens (errorbar/caps, linerange/stems,
  // pointrange/midpoints, crossbar/boxes), sparse mark specimens
  // (jitter/spread, spoke/rays, rug/ticks, step/stairs, qq/cloud,
  // qq_line/match), line/labor-cost-of-wheat (Playfair ratio companion).
  // Drops to 91 when point/style-scales was retired (its Minard content is
  // subsumed by path/trajectory, #1460). Drops to 90 after deleting synthetic
  // point/canvas-scatter and color/continuous; +1 labor-cost → 91; +1
  // facet/grid-space (#1825) → 92.
  const exampleCount = 92;
  await expect(page.locator(".example-grid li")).toHaveCount(exampleCount);
  await expect(page.locator('img[src*="/previews/"]')).toHaveCount(exampleCount);
});

test("gallery filtering is URL-addressable, preserves theme, and restores history", async ({
  page,
}) => {
  await page.goto("/examples?theme=dark");
  await waitForHydration(page);
  const search = page.getByRole("searchbox", { name: "Filter" });
  // Shared with scripts/gallery.test.ts — must hit haystack (id/title/tags/section).
  // Chart Labs copy and deleted meta descriptions are not indexed (#765/#773).
  await search.fill(GALLERY_FILTER_JOURNEY_QUERY);
  const q = GALLERY_FILTER_JOURNEY_QUERY;
  await expect(page).toHaveURL(new RegExp(`theme=dark.*q=${q}|q=${q}.*theme=dark`));
  await expect(page.locator(".example-grid li").first()).toBeVisible();
  const linkedCount = await page.locator(".example-grid li").count();
  expect(linkedCount).toBeGreaterThan(0);
  await page.getByLabel("Category").selectOption(GALLERY_FILTER_JOURNEY_CATEGORY);
  await expect(page).toHaveURL(new RegExp(`category=${GALLERY_FILTER_JOURNEY_CATEGORY}`));
  await page.goBack();
  await expect(page.getByLabel("Category")).toHaveValue("");
  await expect(page.locator(".example-grid li").first()).toBeVisible();
});

test("unknown gallery filter values reset without dropping unrelated params", async ({ page }) => {
  await page.goto("/examples?theme=dark&category=unknown&tag=nope");
  await expect(page.getByText("Unsupported filters were reset.")).toBeVisible();
  await expect(page).toHaveURL(/theme=dark/);
  await expect(page).not.toHaveURL(/category=unknown|tag=nope/);
});

test("detail is specimen-first and orders Svelte, builder, then JSON without a React stub", async ({
  page,
}) => {
  await page.goto("/examples/line/multi-series");
  await expect(page.locator(".gg-example-frame")).toBeVisible();
  const tabs = page.getByRole("tablist", { name: "Code representations" }).getByRole("tab");
  await expect(tabs).toHaveText(["Svelte", "Builder (TS)", "Spec (JSON)"]);
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Svelte, builder, JSON" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in Playground" })).toHaveCount(0);
  await expect(page.locator(".related li")).toHaveCount(3);
});

test("detail shows a React tab after Svelte only when Example.tsx exists", async ({ page }) => {
  await page.goto("/examples/smooth/loess-scatter");
  const tabs = page.getByRole("tablist", { name: "Code representations" }).getByRole("tab");
  await expect(tabs).toHaveText(["Svelte", "React", "Builder (TS)", "Spec (JSON)"]);
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Svelte, React, builder, JSON" })).toBeVisible();
});

test("gallery React tab exposes the authored inspection example", async ({ page }) => {
  await page.goto("/examples/interaction/tooltip");
  await waitForHydration(page);
  const code = page.locator(".code-section");
  const svelte = code.getByRole("tab", { name: "Svelte", exact: true });
  const react = code.getByRole("tab", { name: "React", exact: true });
  await expect(svelte).toHaveAttribute("aria-selected", "true");
  await expect(code.getByRole("tabpanel")).toContainText("<script lang=");
  await react.click();
  await expect(react).toHaveAttribute("aria-selected", "true");
  await expect(code.getByRole("tabpanel")).toContainText("function PenguinInspection");
  await expect(code.getByRole("tabpanel")).toContainText('contentMode="interactive"');
  await expect(code.getByRole("tabpanel")).toContainText("Remember this penguin");
});

for (const [path, width, height] of [
  ["/examples/point/scatter-color", 640, 400],
  ["/examples/interaction/linked-views", 640, 1140],
  ["/examples/interaction/legend-focus", 960, 320],
] as const) {
  test(`VR detail isolates ${path} at canonical geometry`, async ({ page }) => {
    await page.goto(`${path}?vr&theme=light`);
    // Under ?vr, page prose chrome is hidden; the frame stays measurable.
    await expect(page.locator(".example-prose:visible")).toHaveCount(0);
    const frame = page.locator(".gg-example-frame");
    await expect(frame).toBeVisible();
    await expect(frame).toHaveCSS("width", `${String(width)}px`);
    await expect(frame).toHaveCSS("height", `${String(height)}px`);
  });
}
