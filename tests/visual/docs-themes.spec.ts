import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";

import { waitForHydration } from "./helpers/hydration";
import { wcagViolations } from "./helpers/wcag";

const WIDTHS = [375, 768, 1024, 1280, 1600] as const;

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

const themeButton = (page: Page, name: string) =>
  page.getByRole("button", { name: `${name} ${name.toLowerCase()}`, exact: true });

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
    await expect(page.getByRole("heading", { level: 2 })).toHaveText([
      "Editorial",
      "Core and R",
      "Classic and dark",
    ]);
    const cards = page.getByRole("main").getByRole("listitem");
    await expect(cards).toHaveCount(32);
    const lefts = await cards.evaluateAll((items) =>
      items.map((item) => Math.round(item.getBoundingClientRect().left)),
    );
    expect(new Set(lefts).size).toBe(columns);
  });
}

test("each theme draws the same three series", async ({ page }) => {
  await page.goto("/themes");
  const charts = await page
    .getByRole("main")
    .getByRole("listitem")
    .evaluateAll((cards) =>
      cards.map((card) => ({
        points: [...card.querySelectorAll("path")]
          .map((path) => path.getAttribute("d")!.split("L").length)
          .filter((count) => count > 2),
        text: [...card.querySelectorAll("text")]
          .map((node) => node.textContent)
          .filter((text) => !/^\d+$/.test(text)),
      })),
    );
  expect(charts).toHaveLength(32);
  for (const chart of charts) {
    expect(chart).toEqual({
      points: [55, 55, 55],
      text: ["Stocks, bread, and exports", "Britain, 1770 to 1824", "Stocks", "Bread", "Exports"],
    });
  }
});

test("a theme card opens a chart, a palette choice, and code to copy", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/themes");
  await waitForHydration(page);
  const card = themeButton(page, "Economist");
  await card.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Economist", exact: true });
  const chart = (theme: string, palette: string) =>
    page.getByRole("group", {
      name: `Stocks, bread, and exports with the theme ${theme} and the palette ${palette}`,
    });
  const strokes = () =>
    dialog
      .getByRole("img", { name: /^Stocks, bread/ })
      .locator("path[stroke^='#']")
      .evaluateAll((lines) => [...new Set(lines.map((line) => line.getAttribute("stroke")))]);
  await expect(chart("economist", "economist")).toBeVisible({ timeout: 60_000 });
  await expect(dialog.getByRole("combobox", { name: "Palette" })).toHaveValue("economist");
  expect(await strokes()).toEqual(["#6794a7", "#014d64", "#01a2d9"]);

  await dialog.getByRole("combobox", { name: "Palette" }).selectOption({ label: "Colorblind" });
  await expect.poll(strokes).toContain("#E69F00");
  const code = dialog.getByRole("region", { name: "Code example" });
  await expect(code).toContainText('<ScaleColorDiscrete scheme="colorblind" />');
  await expect(code).toContainText('<Theme name="economist" />');

  // A theme brings its own palette.
  await dialog.getByRole("combobox", { name: "Theme" }).selectOption({ label: "WSJ" });
  await expect(page.getByRole("dialog", { name: "WSJ" })).toBeVisible();
  await expect(chart("wsj", "wsj")).toBeVisible();
  await page.getByRole("tab", { name: "TypeScript" }).click();
  await page.getByRole("button", { name: "Copy code" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('.scaleColorDiscrete({ scheme: "wsj" })\n  .theme("wsj")');

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card).toBeFocused();
});

test("Escape closes the tooltip of the chart, and then the dialog", async ({ page }) => {
  await page.goto("/themes");
  await waitForHydration(page);
  await themeButton(page, "Dark").click();
  const chart = page.getByRole("dialog").getByRole("group", { name: /^Stocks, bread/ });
  await chart.focus({ timeout: 60_000 });
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tooltip")).toContainText("Exports");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(themeButton(page, "Dark")).toBeFocused();
});

test("a click on the backdrop closes the dialog, and a text selection does not", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/themes");
  await waitForHydration(page);
  await themeButton(page, "Economist").click();
  const dialog = page.getByRole("dialog");
  const code = (await dialog.getByRole("region", { name: "Code example" }).boundingBox())!;
  await page.mouse.move(code.x + 40, code.y + 40);
  await page.mouse.down();
  await page.mouse.move(5, 400, { steps: 5 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.mouse.click(5, 400);
  await expect(dialog).toHaveCount(0);
});

test("the themes page loads the chart code when a card opens", async ({ page }) => {
  const sizes: Promise<number>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script")
      sizes.push(response.body().then((body) => body.length));
  });
  const loaded = async () => (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0);
  await page.goto("/themes");
  await waitForHydration(page);
  await themeButton(page, "Economist").hover();
  await page.waitForLoadState("networkidle");
  // The chart code has more than 1 MB.
  expect(await loaded()).toBeLessThan(400_000);
  await themeButton(page, "Economist").click();
  await expect(page.getByRole("dialog").getByRole("group", { name: /^Stocks/ })).toBeVisible({
    timeout: 60_000,
  });
  expect(await loaded()).toBeGreaterThan(1_000_000);
});

for (const mode of ["light", "dark"]) {
  for (const [width, height] of [
    [1440, 900],
    [375, 812],
  ] as const) {
    test(`the theme dialog fits and has no WCAG AA violation at ${String(width)}px in ${mode} mode`, async ({
      page,
    }) => {
      await page.addInitScript({ content: axe.source });
      await page.setViewportSize({ width, height });
      await page.goto(`/themes?theme=${mode}`);
      await waitForHydration(page);
      for (const name of ["Economist", "Void", "Solarized"]) {
        await themeButton(page, name).click();
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByRole("group", { name: /^Stocks/ })).toBeVisible({
          timeout: 60_000,
        });
        const box = (await dialog.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        expect(await dialog.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
        expect(await wcagViolations(page), name).toEqual([]);
        await dialog.evaluate((node) => {
          node.scrollTo(0, node.scrollHeight);
        });
        const close = dialog.getByRole("button", { name: "Close" });
        expect((await close.boundingBox())!.y).toBeGreaterThanOrEqual(0);
        await close.click();
        await expect(dialog).toHaveCount(0);
      }
    });
  }
}

test("themes has no horizontal overflow at all five widths", async ({ page }) => {
  await page.goto("/themes?theme=light");
  await expect(page.getByRole("heading", { name: "Editorial" })).toBeVisible();

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForFunction(
      () => document.documentElement.scrollWidth <= window.innerWidth,
      undefined,
      { timeout: 10_000 },
    );
  }
});

test("a theme card has a visible focus ring and border in forced colors", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await page.goto("/themes?theme=light");
  await waitForHydration(page);
  // Tab: a style can show the ring for the keyboard only.
  await page.getByRole("link", { name: "themes reference" }).focus();
  await page.keyboard.press("Tab");
  const card = themeButton(page, "Economist");
  await expect(card).toBeFocused();
  const style = await card.evaluate((node) => {
    const { borderTopStyle, outlineStyle, outlineWidth } = getComputedStyle(node);
    return { borderTopStyle, outlineStyle, outlineWidth };
  });
  expect(style.borderTopStyle).toBe("solid");
  expect(style.outlineStyle).not.toBe("none");
  expect(Number(style.outlineWidth.replace("px", ""))).toBeGreaterThanOrEqual(2);
});
