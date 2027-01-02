import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";

import { contrastRatio, relativeLuminance } from "./helpers/contrast";
import { waitForHydration } from "./helpers/hydration";
import { countScriptBytes } from "./helpers/scripts";
import { wcagViolations } from "./helpers/wcag";

const WIDTHS = [375, 768, 1024, 1280, 1600] as const;
const MATRIX_VIEWPORTS = [
  [1440, 900],
  [1280, 800],
  [375, 812],
] as const;

const GROUP_HEADINGS = [
  "Editorial and Publication",
  "Minimal and Structural",
  "Dark and Tinted",
  "Utility and Canvas-free",
];

const themeButton = (page: Page, label: string, name: string) =>
  page
    .locator("main section ul")
    .getByRole("button", { name: new RegExp(`^${label}\\s+${name}\\b`) });

test("themes is a first-class route from site navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/themes?theme=light");
  await expect(
    page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Themes" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Themes" }),
  ).toBeVisible();
});

for (const { mode, width, height, columns } of [
  { mode: "light", width: 1440, height: 900, columns: 3 },
  { mode: "dark", width: 900, height: 900, columns: 2 },
  { mode: "light", width: 375, height: 812, columns: 1 },
]) {
  test(`the grid of themes has ${String(columns)} column(s) at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/themes?theme=${mode}`);
    await expect(page.getByRole("main")).not.toContainText("One chart in each built-in theme.");
    const groupHeadings = page.locator("main section:not(#theme-workbench) > h2");
    await expect(groupHeadings).toHaveText(GROUP_HEADINGS);
    const cards = page.locator("main section:not(#theme-workbench)").getByRole("listitem");
    await expect(cards).toHaveCount(32);
    const lefts = await cards.evaluateAll((items) =>
      items.map((item) => Math.round(item.getBoundingClientRect().left)),
    );
    expect(new Set(lefts).size).toBe(columns);
    const diffs = await cards.locator(".diff").allTextContents();
    expect(diffs).toHaveLength(32);
    for (const diff of diffs) {
      expect(diff.trim().length).toBeGreaterThan(15);
    }
  });
}

test("each theme card renders the faceted multi-feature specimen", async ({ page }) => {
  await page.goto("/themes");
  const charts = await page
    .locator("main section:not(#theme-workbench)")
    .getByRole("listitem")
    .evaluateAll((cards) =>
      cards.map((card) => ({
        strips: [...card.querySelectorAll(".gg-strip text")].map((node) => node.textContent),
        axisTitles: [...card.querySelectorAll(".gg-axis-title")].map((node) => node.textContent),
        caption: [...card.querySelectorAll(".gg-caption")].map((node) => node.textContent),
        hasArea: card.querySelectorAll(".gg-areas path").length > 0,
      })),
    );
  expect(charts).toHaveLength(32);
  for (const chart of charts) {
    expect(chart).toEqual({
      strips: ["1770–1797", "1798–1824"],
      axisTitles: ["Year", "Index"],
      caption: ["Source: Playfair (1824)"],
      hasArea: true,
    });
  }
});

test("top workbench renders on load without a blank void and switches in place", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/themes");
  await waitForHydration(page);

  const workbench = page.locator("#theme-workbench");
  await expect(workbench).toBeVisible();
  const workbenchBox = (await workbench.boundingBox())!;
  const firstGroupBox = (await page
    .getByRole("heading", { name: "Editorial and Publication" })
    .boundingBox())!;
  expect(workbenchBox.y).toBeLessThan(firstGroupBox.y);

  const stage = workbench.locator(".chart");
  const heightBefore = (await stage.boundingBox())!.height;
  const staticSvg = workbench.locator("svg").first();
  await expect(staticSvg).toBeVisible();
  expect((await staticSvg.boundingBox())!.height).toBeGreaterThan(200);

  const liveChart = (theme: string, palette: string) =>
    workbench.getByRole("group", {
      name: `Stocks, bread, and exports with the theme ${theme} and the palette ${palette}`,
    });
  const strokes = () =>
    workbench
      .getByRole("img", { name: /^Stocks, bread/ })
      .locator("path[stroke^='#']")
      .evaluateAll((lines) => [...new Set(lines.map((line) => line.getAttribute("stroke")))]);

  await workbench.getByRole("combobox", { name: "Palette" }).selectOption({ label: "Colorblind" });
  await expect(liveChart("economist", "colorblind")).toBeVisible({ timeout: 60_000 });
  await expect.poll(strokes).toContain("#E69F00");
  const heightAfter = (await stage.boundingBox())!.height;
  expect(Math.abs(heightAfter - heightBefore)).toBeLessThan(1);

  const code = workbench.getByRole("region", { name: "Code example" });
  await expect(code).toContainText('<ScaleColorDiscrete scheme="colorblind" />');
  await expect(code).toContainText('<Theme name="economist" />');

  await workbench.getByRole("combobox", { name: "Theme" }).selectOption({ label: "WSJ" });
  await expect(workbench.getByRole("heading", { name: "WSJ" })).toBeVisible();
  await expect(liveChart("wsj", "wsj")).toBeVisible();
  await workbench.getByRole("tab", { name: "TypeScript" }).click();
  await workbench.getByRole("button", { name: "Copy code" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('.scaleColorDiscrete({ scheme: "wsj" })\n  .theme("wsj")');

  const darkCard = themeButton(page, "Dark", "dark");
  await darkCard.click();
  await expect(workbench.getByRole("heading", { name: "Dark" })).toBeVisible();
  await expect(liveChart("dark", "flexoki")).toBeVisible();
  await expect(darkCard).toHaveAttribute("aria-pressed", "true");
});

test("switching themes before the live chart chunk finishes shows the static fallback", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const loaded = countScriptBytes(page);
  await page.goto("/themes");
  await waitForHydration(page);
  // Chart stack stays deferred until user intent on the workbench.
  expect(await loaded()).toBeLessThan(400_000);

  let held = 0;
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_app/immutable/chunks/*.js", async (route) => {
    held += 1;
    await gate;
    await route.continue();
  });

  const workbench = page.locator("#theme-workbench");
  await workbench
    .getByRole("combobox", { name: "Theme" })
    .selectOption({ label: "Solarized Dark" });
  await expect(workbench.locator(".chart")).toHaveCSS("background-color", "rgb(0, 43, 54)");
  const fallbackSvg = workbench.locator(".static svg");
  await expect(fallbackSvg).toBeVisible();
  expect((await fallbackSvg.boundingBox())!.height).toBeGreaterThan(200);
  await expect.poll(() => held).toBeGreaterThan(0);

  release?.();
  await expect(
    workbench.getByRole("group", {
      name: "Stocks, bread, and exports with the theme solarizeddark and the palette solarized",
    }),
  ).toBeVisible({ timeout: 60_000 });
  const totalScriptBytes = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((entry) => (entry as PerformanceResourceTiming).initiatorType === "script")
      .reduce((sum, entry) => sum + (entry as PerformanceResourceTiming).decodedBodySize, 0),
  );
  expect(totalScriptBytes).toBeGreaterThan(1_000_000);
});

for (const mode of ["light", "dark"] as const) {
  for (const [width, height] of MATRIX_VIEWPORTS) {
    test(`solarized cards use authentic grounds and pass WCAG AA text contrast at ${String(width)}px in ${mode} mode`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`/themes?theme=${mode}`);

      const expectations = [
        { label: "Solarized", name: "solarized", bg: "rgb(253, 246, 227)", dark: false },
        { label: "Solarized 2", name: "solarized_2", bg: "rgb(238, 232, 213)", dark: false },
        { label: "Solarized Dark", name: "solarizeddark", bg: "rgb(0, 43, 54)", dark: true },
        { label: "Solarized 2 Dark", name: "solarized_2dark", bg: "rgb(7, 54, 66)", dark: true },
      ];

      for (const item of expectations) {
        const chart = themeButton(page, item.label, item.name).locator(".chart");
        const bg = await chart.evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(bg, item.name).toBe(item.bg);
        if (item.dark) {
          expect(relativeLuminance(bg), item.name).toBeLessThan(0.1);
        }

        const texts = await chart.evaluate((el) =>
          [...el.querySelectorAll("svg text")].map((node) => {
            const strip = node.closest(".gg-strip");
            const stripRect = strip?.querySelector("rect");
            return {
              text: node.textContent ?? "",
              fill: getComputedStyle(node).fill,
              background:
                stripRect === null || stripRect === undefined
                  ? getComputedStyle(el).backgroundColor
                  : getComputedStyle(stripRect).fill,
            };
          }),
        );
        expect(texts.length, item.name).toBeGreaterThan(5);
        for (const entry of texts) {
          expect(
            contrastRatio(entry.fill, entry.background),
            `${item.name} "${entry.text}" (${entry.fill} on ${entry.background})`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }
}

test("Escape closes the tooltip of the live workbench chart", async ({ page }) => {
  await page.goto("/themes");
  await waitForHydration(page);
  const workbench = page.locator("#theme-workbench");
  await themeButton(page, "Solarized", "solarized").click();
  const solarizedChart = workbench.getByRole("group", { name: /^Stocks, bread/ });
  await solarizedChart.focus({ timeout: 60_000 });
  await page.keyboard.press("ArrowRight");
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toContainText("Exports");
  const tipColors = await tooltip.evaluate((el) => ({
    fg: getComputedStyle(el).color,
    bg: getComputedStyle(el).backgroundColor,
  }));
  expect(contrastRatio(tipColors.fg, tipColors.bg)).toBeGreaterThanOrEqual(4.5);
  await page.keyboard.press("Escape");
  await expect(tooltip).toHaveCount(0);
});

for (const mode of ["light", "dark"]) {
  for (const [width, height] of MATRIX_VIEWPORTS) {
    test(`the themes page has no WCAG AA violation at ${String(width)}px in ${mode} mode`, async ({
      page,
    }) => {
      await page.addInitScript({ content: axe.source });
      await page.setViewportSize({ width, height });
      await page.goto(`/themes?theme=${mode}`);
      await waitForHydration(page);
      const workbench = page.locator("#theme-workbench");
      for (const name of [
        "Economist",
        "Void",
        "Solarized",
        "Solarized 2",
        "Solarized Dark",
        "Solarized 2 Dark",
      ]) {
        await workbench.getByRole("combobox", { name: "Theme" }).selectOption({ label: name });
        await expect(workbench.getByRole("group", { name: /^Stocks/ })).toBeVisible({
          timeout: 60_000,
        });
        expect(await wcagViolations(page), name).toEqual([]);
      }
    });
  }
}

for (const mode of ["light", "dark"] as const) {
  test(`themes has no horizontal overflow at all five widths in ${mode} mode`, async ({ page }) => {
    await page.goto(`/themes?theme=${mode}`);
    await expect(page.getByRole("heading", { name: "Editorial and Publication" })).toBeVisible();

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 800 });
      await page.waitForFunction(
        () => document.documentElement.scrollWidth <= window.innerWidth,
        undefined,
        { timeout: 10_000 },
      );
    }
  });
}

test("a theme card has a visible focus ring, border, and active highlight in forced colors", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await page.goto("/themes?theme=light");
  await waitForHydration(page);
  const card = themeButton(page, "Economist", "economist");
  await expect(card).toHaveAttribute("aria-pressed", "true");
  const activeStyle = await card.evaluate((node) => {
    const { outlineStyle, outlineWidth } = getComputedStyle(node);
    return { outlineStyle, outlineWidth };
  });
  expect(activeStyle.outlineStyle).not.toBe("none");
  expect(Number(activeStyle.outlineWidth.replace("px", ""))).toBeGreaterThanOrEqual(2);
  await card.focus();
  await page.keyboard.press("Tab");
  const next = themeButton(page, "Economist White", "economist_white");
  await expect(next).toBeFocused();
  const style = await next.evaluate((node) => {
    const { borderTopStyle, outlineStyle, outlineWidth } = getComputedStyle(node);
    return { borderTopStyle, outlineStyle, outlineWidth };
  });
  expect(style.borderTopStyle).toBe("solid");
  expect(style.outlineStyle).not.toBe("none");
  expect(Number(style.outlineWidth.replace("px", ""))).toBeGreaterThanOrEqual(2);
});
