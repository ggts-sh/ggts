import { expect, test } from "@playwright/test";

import { waitForHydration } from "./helpers/hydration";

const WIDTHS = [375, 768, 1024, 1280, 1600] as const;

test("palettes is a first-class route from site navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/palettes?theme=light");
  await expect(
    page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Palettes" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Palettes" }),
  ).toBeVisible();

  // Palettes sits between Themes and Reference in primary nav order.
  const primary = page.getByRole("navigation", { name: "Primary" });
  const labels = await primary.getByRole("link").allTextContents();
  const themesIdx = labels.indexOf("Themes");
  const palettesIdx = labels.indexOf("Palettes");
  const referenceIdx = labels.indexOf("Reference");
  expect(themesIdx).toBeGreaterThanOrEqual(0);
  expect(palettesIdx).toBe(themesIdx + 1);
  expect(referenceIdx).toBe(palettesIdx + 1);
});

test("categorical palettes show ordered swatches and reverse without hex code chrome", async ({
  page,
}) => {
  await page.goto("/palettes?theme=light");
  await waitForHydration(page);

  const region = page.getByRole("region", { name: "Categorical palettes" });
  const rows = region.getByRole("list", { name: "Categorical palettes" }).locator(":scope > li");
  // Default order is label-alphabetical (sort control: Name/Color count).
  await expect(rows).toHaveCount(47);
  await expect(rows.locator(".name")).toHaveText([
    "actonS",
    "bamakoS",
    "batlowKS",
    "batlowS",
    "batlowWS",
    "bilbaoS",
    "budaS",
    "Canva",
    "Colorblind",
    "Dark2",
    "davosS",
    "devonS",
    "Economist",
    "Few",
    "Few Dark",
    "Few Light",
    "FiveThirtyEight",
    "Flexoki",
    "glasgowS",
    "grayCS",
    "hawaiiS",
    "Hue",
    "Hue Circle",
    "imolaS",
    "Ipsum",
    "Jewel Bright",
    "lajollaS",
    "lapazS",
    "lipariS",
    "naviaS",
    "nuukS",
    "Observable 10",
    "osloS",
    "Pander",
    "Paul Tol",
    "Seattle Grays",
    "Solarized",
    "Stata",
    "Tableau 20",
    "Tableau Color Blind",
    "tokyoS",
    "turkuS",
    "WSJ",
    "WSJ Black/Green",
    "WSJ Dem/Rep",
    "WSJ R/G/B/Y",
    "WSJ Red/Green",
  ]);
  await expect(rows.locator(".capacity")).toHaveText([
    "10 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "4 colors",
    "8 colors",
    "8 colors",
    "10 colors",
    "10 colors",
    "9 colors",
    "8 colors",
    "8 colors",
    "8 colors",
    "3 colors",
    "8 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "19 colors",
    "10 colors",
    "9 colors",
    "9 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "8 colors",
    "12 colors",
    "5 colors",
    "8 colors",
    "15 colors",
    "20 colors",
    "10 colors",
    "10 colors",
    "10 colors",
    "6 colors",
    "4 colors",
    "3 colors",
    "4 colors",
    "2 colors",
  ]);

  // Sort control re-orders by capacity, ties broken by label: the single
  // 2-color scheme leads.
  await region.getByRole("combobox", { name: "Sort" }).selectOption("capacity");
  await expect(rows.locator(".name").first()).toHaveText("WSJ Red/Green");

  // Row buttons carry a concise explicit name — swatch hex must NOT fold
  // into it (presentational-children strips list roles inside buttons).
  const observable = region.getByRole("button", {
    name: "Observable 10, 10 colors",
    exact: true,
  });
  const swatches = observable.locator(".strip .cell");
  await expect(swatches).toHaveCount(10);
  // Hex lives in title tooltips only — not as visible code under every chip.
  await expect(swatches.first()).toHaveAttribute("title", "#4269d0");
  await expect(swatches.last()).toHaveAttribute("title", "#9498a0");
  await expect(swatches.first().locator("code")).toHaveCount(0);

  // One shared preview chart hydrates eagerly; pinned default is Observable 10.
  const preview = page.getByRole("region", { name: "Palette preview" });
  await expect(preview.locator(".gg-plot-root")).toHaveAttribute("data-gg-ready", "true", {
    timeout: 30_000,
  });
  const firstMark = preview.locator(".gg-plot-root [fill='#4269d0']").first();
  await expect(firstMark).toBeVisible();

  // Hover previews transiently; click pins the selection (aria-pressed).
  // colorblind is in COLORBLIND_SAFE_SCHEMES, so the row name ends in ", CB-safe".
  const colorblind = region.getByRole("button", {
    name: "Colorblind, 8 colors, CB-safe",
    exact: true,
  });
  await colorblind.hover();
  await expect(preview.getByRole("heading", { name: "Colorblind" })).toBeVisible();
  await colorblind.click();
  await expect(colorblind).toHaveAttribute("aria-pressed", "true");
  await expect(preview.getByRole("heading", { name: "Colorblind" })).toBeVisible();

  // Screen-reader announcement tracks the previewed scheme.
  await expect(page.getByRole("status")).toContainText("Previewing Colorblind");

  // Exact inspect: tooltip on the bar, no full-panel crosshair guides.
  const capture = preview.locator(".gg-capture");
  await capture.focus();
  await capture.press("ArrowRight");
  const tooltip = preview.locator(".gg-tooltip");
  await expect(tooltip).toBeVisible();
  await expect(preview.locator(".gg-crosshair")).toHaveCount(0);

  await region.getByRole("checkbox", { name: "Reverse" }).check();
  await expect(swatches.first()).toHaveAttribute("title", "#9498a0");
  await expect(swatches.last()).toHaveAttribute("title", "#4269d0");
  await region.getByRole("button", { name: /Observable 10/ }).click();
  await expect(preview.locator(".gg-plot-root [fill='#9498a0']").first()).toBeVisible();

  // No per-palette CopyCode.
  await expect(region.getByRole("button", { name: /^Copy / })).toHaveCount(0);

  await region.getByRole("combobox", { name: "Chart paper" }).selectOption("dark");
  await expect(preview.locator(".gg-paper")).toHaveAttribute("fill", "var(--gg-paper, #16181d)");
});

test("palette deep links pre-select and re-apply on same-route navigation", async ({ page }) => {
  await page.goto("/palettes?scheme=colorblind&theme=light");

  const region = page.getByRole("region", { name: "Categorical palettes" });
  const preview = page.getByRole("region", { name: "Palette preview" });
  const colorblind = region.getByRole("button", {
    name: "Colorblind, 8 colors, CB-safe",
    exact: true,
  });
  await expect(colorblind).toHaveAttribute("aria-pressed", "true");
  await expect(preview.getByRole("heading", { name: "Colorblind" })).toBeVisible();
  await expect(colorblind).toBeInViewport();

  // Same-route query change WITHOUT remount (injected same-origin link — the
  // router intercepts it and keeps the page component alive): the new scheme
  // must still pre-select.
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = "/palettes?scheme=pander";
    link.id = "deep-link-probe";
    link.textContent = "probe";
    document.body.append(link);
  });
  await page.click("#deep-link-probe");
  const pander = region.getByRole("button", {
    name: "Pander, 8 colors, CB-safe",
    exact: true,
  });
  await expect(pander).toHaveAttribute("aria-pressed", "true");
  await expect(preview.getByRole("heading", { name: "Pander" })).toBeVisible();
});

test("sequential color compares direction, custom stops, and a pinned domain on raster", async ({
  page,
}) => {
  await page.goto("/palettes/ramps?theme=light");
  await waitForHydration(page);

  // The consolidated catalog retains inferno without the redundant magma choice.
  const index = page.getByRole("list", { name: "Sequential color schemes" });
  await expect(index.getByText("inferno", { exact: true })).toBeVisible();
  await expect(index.getByText("magma", { exact: true })).toHaveCount(0);

  const region = page.getByRole("region", { name: "Sequential color scales" });
  const cards = region
    .getByRole("list", { name: "Sequential scale examples" })
    .locator(":scope > li");
  await expect(cards).toHaveCount(4);
  await expect(cards.getByRole("heading", { level: 3 })).toHaveText([
    "Viridis",
    "Reversed",
    "Custom range",
    "Pinned domain",
  ]);

  for (const card of await cards.all()) {
    await card.scrollIntoViewIfNeeded();
    await card.locator(".plot-panel").hover();
    await expect(card.locator(".gg-plot-root")).toHaveAttribute("data-gg-ready", "true", {
      timeout: 30_000,
    });
    // Raster surface, not the old 6-point scatter.
    await expect(card.locator(".gg-points circle")).toHaveCount(0);
  }

  // Pinned domain uses Macdonell man-counts mid-window (catalog RASTER_Z_DOMAIN).
  const pinnedLabels = cards.nth(3).locator(".gg-legend-label");
  await expect(pinnedLabels.first()).toBeVisible();
  await expect(pinnedLabels.last()).toBeVisible();
  const firstLabel = (await pinnedLabels.first().textContent()) ?? "";
  const lastLabel = (await pinnedLabels.last().textContent()) ?? "";
  expect(Number(firstLabel)).toBeLessThan(Number(lastLabel));
  expect(Number(firstLabel)).toBeGreaterThan(0);
  expect(Number(lastLabel)).toBeLessThanOrEqual(100);

  // One section-level authoring fragment only (not four per-ramp code blocks).
  await expect(region.getByRole("button", { name: "Copy code" })).toHaveCount(1);
  await expect(region.locator("pre code")).toContainText('scheme: "viridis"');
  await expect(region.locator("pre code")).toContainText("GeomRaster");
});

test("palettes has no horizontal overflow at all five widths", async ({ page }) => {
  await page.goto("/palettes?theme=light");
  await expect(page.getByRole("list", { name: "Categorical palettes" })).toBeVisible();

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForFunction(
      () => document.documentElement.scrollWidth <= window.innerWidth,
      undefined,
      { timeout: 10_000 },
    );
  }
});
