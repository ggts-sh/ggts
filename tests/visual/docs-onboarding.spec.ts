/** Getting Started and Coming from ggplot2 as a new reader uses them. */
import { expect, test, type Page } from "@playwright/test";

import { waitForHydration } from "./helpers/hydration";

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 375, height: 812 };
const TARGETS = [
  {
    name: "React",
    hash: "react",
    install: "bun add @ggts-sh/react @ggts-sh/core",
  },
  {
    name: "Svelte",
    hash: "svelte",
    install: "bun add @ggts-sh/svelte @ggts-sh/core",
  },
  {
    name: "TypeScript headless",
    hash: "typescript-headless",
    install: "bun add @ggts-sh/core @ggts-sh/spec",
  },
  {
    name: "Agent sandbox",
    hash: "agent-sandbox",
    install: "bun add --dev @ggts-sh/cli @ggts-sh/skill",
  },
] as const;

const targets = (page: Page) => page.getByRole("radiogroup", { name: "Target" });
const target = (page: Page, name: string) => targets(page).getByRole("radio", { name });
/** Only the text of the open target is visible. */
const visibleText = (page: Page, text: string) =>
  page.locator("article").getByText(text, { exact: true }).filter({ visible: true });

async function expectOpen(page: Page, name: string): Promise<void> {
  for (const entry of TARGETS) {
    const open = entry.name === name;
    await expect(target(page, entry.name)).toBeChecked({ checked: open });
    await expect(visibleText(page, entry.install)).toHaveCount(open ? 1 : 0);
  }
}

for (const size of [DESKTOP, MOBILE]) {
  test(`each target shows its own install command and chart at ${String(size.width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto("/guide/getting-started");
    await waitForHydration(page);
    await expectOpen(page, "React");
    // React is open, so it comes last.
    for (const { name, hash } of [...TARGETS.slice(1), TARGETS[0]]) {
      await target(page, name).click();
      await expectOpen(page, name);
      expect(new URL(page.url()).hash).toBe(`#${hash}`);
      const charts = page
        .locator("article")
        .getByRole("img", { name: /Flipper length/ })
        .filter({ visible: true });
      await expect(charts).toHaveCount(name === "Agent sandbox" ? 0 : 1);
    }
    // The reader sees each option without scrolling the bar.
    const [bar, last] = await Promise.all([
      targets(page).boundingBox(),
      targets(page).getByText("Agent sandbox").boundingBox(),
    ]);
    expect(last!.x + last!.width).toBeLessThanOrEqual(bar!.x + bar!.width);
  });
}

test("the arrow keys change the target and the package manager", async ({ page }) => {
  await page.goto("/guide/getting-started");
  await waitForHydration(page);
  await target(page, "React").focus();
  await page.keyboard.press("ArrowRight");
  await expectOpen(page, "Svelte");
  await expect(target(page, "Svelte")).toBeFocused();

  await page.keyboard.press("Tab");
  const managers = page
    .getByRole("radiogroup", { name: "Package manager" })
    .filter({ visible: true });
  await expect(managers.getByRole("radio", { name: "bun", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(visibleText(page, "npm install @ggts-sh/svelte @ggts-sh/core")).toBeVisible();
});

test("the package manager stays the same on each target", async ({ page }) => {
  await page.goto("/guide/getting-started");
  await waitForHydration(page);
  await page
    .getByRole("radiogroup", { name: "Package manager" })
    .filter({ visible: true })
    .getByRole("radio", { name: "pnpm" })
    .click();
  await target(page, "Agent sandbox").click();
  await expect(visibleText(page, "pnpm add --save-dev @ggts-sh/cli @ggts-sh/skill")).toBeVisible();
});

test("the target switcher stays at the top while the reader scrolls through a target", async ({
  page,
}) => {
  await page.setViewportSize(MOBILE);
  await page.goto("/guide/getting-started");
  await waitForHydration(page);
  await page
    .locator("article")
    .getByRole("img", { name: /Flipper length/ })
    .filter({ visible: true })
    .scrollIntoViewIfNeeded();
  await expect(targets(page)).toBeInViewport({ ratio: 1 });
  const header = await page.getByRole("banner").boundingBox();
  const bar = await targets(page).boundingBox();
  expect(Math.abs(bar!.y - (header!.y + header!.height))).toBeLessThanOrEqual(1);
});

test("switching from a tall target while stuck anchors the switcher top below the header", async ({
  page,
}) => {
  await page.setViewportSize(MOBILE);
  await page.goto("/guide/getting-started");
  await waitForHydration(page);
  await page
    .locator("article")
    .getByRole("img", { name: /Flipper length/ })
    .filter({ visible: true })
    .scrollIntoViewIfNeeded();
  await expect(targets(page)).toBeInViewport({ ratio: 1 });
  await target(page, "Agent sandbox").click();
  await expectOpen(page, "Agent sandbox");
  const header = (await page.getByRole("banner").boundingBox())!;
  const bar = (await targets(page).boundingBox())!;
  expect(Math.abs(bar.y - (header.y + header.height))).toBeLessThanOrEqual(2);
});

test("an address with a target opens that target", async ({ page }) => {
  await page.goto("/guide/getting-started#typescript-headless");
  await waitForHydration(page);
  await expectOpen(page, "TypeScript headless");
  await expect(targets(page)).toBeInViewport();

  await page.setViewportSize(DESKTOP);
  await page
    .getByRole("navigation", { name: "On this page" })
    .getByRole("link", { name: "Svelte" })
    .click();
  await expectOpen(page, "Svelte");
});

test("the target switcher works without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/guide/getting-started");
  await expectOpen(page, "React");
  await target(page, "Svelte").click();
  await expectOpen(page, "Svelte");
  await context.close();
});

test("the copy button copies the command of the selected package manager", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Only Chromium lets a test read the clipboard");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/guide/getting-started#agent-sandbox");
  await waitForHydration(page);
  await page
    .getByRole("radiogroup", { name: "Package manager" })
    .filter({ visible: true })
    .getByRole("radio", { name: "npm", exact: true })
    .click();
  await page.getByRole("button", { name: "Copy code" }).filter({ visible: true }).first().click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "npm install --save-dev @ggts-sh/cli @ggts-sh/skill",
  );
});

test("the homepage and the sidebar lead to the ggplot2 guide, which shows R beside ggts", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("region", { name: "One chart in five languages" })
    .getByRole("link", { name: "Coming from ggplot2" })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Coming from ggplot2");
  await waitForHydration(page);

  const languages = page.getByRole("radiogroup", { name: "Language" });
  await expect(languages.getByRole("radio")).toHaveCount(4);
  await expect(languages.locator("label span")).toHaveText([
    "React",
    "Svelte",
    "TypeScript",
    "R ggplot2",
  ]);
  await expect(languages.getByRole("radio", { name: "React" })).toBeChecked();
  await expect(page.getByText("library(ggplot2)")).toBeHidden();
  const codeGroup = page.locator(".switch-code").first();
  const panelHeight = (await codeGroup.locator(".switch-code-panels").boundingBox())!.height;
  await languages.getByRole("radio", { name: "R ggplot2" }).click();
  await expect(page.getByText("library(ggplot2)")).toBeVisible();
  expect((await codeGroup.locator(".switch-code-panels").boundingBox())!.height).toBe(panelHeight);
  await languages.getByRole("radio", { name: "Svelte" }).click();
  await expect(page.getByText("library(ggplot2)")).toBeHidden();
  expect((await codeGroup.locator(".switch-code-panels").boundingBox())!.height).toBe(panelHeight);
  await expect(
    page.getByRole("img", { name: /Highway fuel economy/ }).filter({ visible: true }),
  ).toHaveCount(1);
  await expect(page.getByRole("row", { name: "scale_x_log10() <ScaleXLog10 />" })).toBeVisible();

  await page.setViewportSize(DESKTOP);
  await page.goto("/guide/getting-started");
  await page
    .getByRole("navigation", { name: "Docs pages" })
    .getByRole("link", { name: "Coming from ggplot2" })
    .click();
  await expect(page).toHaveURL(/\/guide\/coming-from-ggplot2$/);
});

test("the ggplot2 guide fits a phone", async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await page.goto("/guide/coming-from-ggplot2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(MOBILE.width);
});

test("the docs overview orients human readers and states negative scope", async ({ page }) => {
  await page.goto("/docs");
  await expect(page.locator("main")).not.toContainText("Agents read");
  await expect(page.locator("main")).not.toContainText("llms.txt");
  for (const name of [
    "Getting started",
    "Coming from ggplot2",
    "Guides",
    "Agent sandboxes",
    "Reference",
  ]) {
    await expect(
      page.locator("main").getByRole("link", { name, exact: true }).first(),
    ).toBeVisible();
  }
  await expect(
    page.getByRole("heading", { name: "When another library fits better" }),
  ).toBeVisible();
});

test("getting started renders one shared chart specimen without cross-target bleed", async ({
  page,
}) => {
  await page.goto("/guide/getting-started");
  await waitForHydration(page);
  await expect(page.locator("article .guide-chart")).toHaveCount(1);
  await expect(page.locator("article")).not.toContainText("Save the chart as");
  await expect(page.locator("article")).not.toContainText("can run the file too");
  await target(page, "TypeScript headless").click();
  await expect(
    page.locator("article > .switch > .switch-panel").filter({ visible: true }),
  ).not.toContainText("<GGPlot>");
  await target(page, "Agent sandbox").click();
  await expect(
    page.locator("article > .switch > .switch-panel").filter({ visible: true }),
  ).toContainText("validate(spec)");
  await expect(page.locator("article .switch-chart").filter({ visible: true })).toHaveCount(0);
});
