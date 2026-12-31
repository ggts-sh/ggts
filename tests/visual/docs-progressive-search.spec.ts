import { expect, test } from "@playwright/test";

import { waitForHydration } from "./helpers/hydration";

async function expectNoDocumentOverflow(page: import("@playwright/test").Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}

test("Getting started is a markdown guide with install and a complete file", async ({ page }) => {
  await page.goto("/guide/getting-started?theme=light");

  const guide = page.locator("article.guide.prose");
  await expect(guide.getByRole("heading", { level: 1 })).toHaveText("Getting started");
  await expect(guide.getByRole("heading", { level: 2, name: "Choose your surface" })).toBeVisible();
  await expect(
    guide.getByRole("heading", { level: 2, name: "A complete Svelte file" }),
  ).toBeVisible();
  await expect(guide.locator("pre code").first()).toContainText("npm install @ggts-sh/react");
  await expect(guide.locator("pre code").filter({ hasText: "kyotoSakura" }).first()).toContainText(
    'import { kyotoSakura } from "@ggts-sh/core/data"',
  );
  await expectNoDocumentOverflow(page);
});

const DOCS_PAGES = [
  "Getting started",
  "Statistics & positions",
  "Scales & guides",
  "Dates",
  "Facets & coordinates",
  "Interactions",
  "Production",
  "Agent sandboxes",
];

const REFERENCE_PAGES = [
  "Geoms",
  "Stats",
  "Positions",
  "Scales",
  "Guides",
  "Axes",
  "Labels",
  "Labs",
  "Coords",
  "Themes",
  "Palettes",
  "Interactions",
  "CLI",
  "Errors",
  "Advisories",
];

test("the Docs sidebar groups the guides by task, and Reference has its own sidebar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/docs?theme=light");

  const index = page.getByRole("navigation", { name: "Documentation guides" });
  await expect(index.getByRole("heading", { level: 2 })).toHaveText([
    "Start",
    "Core grammar",
    "Agents",
  ]);
  await expect(index.getByRole("link").locator("strong")).toHaveText(DOCS_PAGES);

  const docs = page.getByRole("navigation", { name: "Docs pages" });
  await expect(docs.getByRole("heading", { level: 2 })).toHaveText([
    "Start",
    "Core grammar",
    "Interactions",
    "Production",
    "Agents",
  ]);
  await expect(docs.getByRole("link")).toHaveText(DOCS_PAGES);
  await expectNoDocumentOverflow(page);

  await page.goto("/reference?theme=light");
  const reference = page.getByRole("navigation", { name: "Reference pages" });
  await expect(reference.getByRole("heading", { level: 2 })).toHaveText(["Reference"]);
  await expect(reference.getByRole("link")).toHaveText(REFERENCE_PAGES);
  await expect(docs).toHaveCount(0);

  const primary = page.getByRole("navigation", { name: "Primary" });
  for (const path of ["/guide/errors", "/guide/interaction-reference"]) {
    await page.goto(`${path}?theme=light`);
    await expect(reference, path).toBeVisible();
    await expect(primary.getByRole("link", { name: "Reference" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(primary.getByRole("link", { name: "Docs" })).not.toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Reference");
  }
});

test("a guide has a Markdown copy, and Copy for AI writes it to the clipboard", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Only Chromium lets a test read the clipboard");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/guide/scales-guides?theme=light");
  await waitForHydration(page);

  const link = page.getByRole("link", { name: "Markdown", exact: true });
  const response = await page.request.get((await link.getAttribute("href"))!);
  expect(response.ok()).toBe(true);
  const markdown = await response.text();
  expect(markdown).toMatch(/^# Scales and guides\n/);
  expect(markdown).toContain("/schema/v1.json)");

  await page.getByRole("button", { name: "Copy for AI" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(markdown);
});

test("Copy for AI points to the Markdown page when the request fails", async ({ page }) => {
  await page.goto("/guide/scales-guides?theme=light");
  await waitForHydration(page);
  await page.route("**/guide/scales-guides.md", (route) => route.abort());
  await page.getByRole("button", { name: "Copy for AI" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Copy failed. Open the Markdown page." }),
  ).toBeVisible();
});

test("prerendered Docs and getting-started remain useful without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/docs?theme=light");
  await expect(page.getByRole("navigation", { name: "Documentation guides" })).toContainText(
    "Getting started",
  );
  await page.goto("/guide/getting-started?theme=light");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Getting started");
  await expect(page.locator("pre code").first()).toContainText("npm install @ggts-sh/react");
  await expect(page.locator("pre code").filter({ hasText: "kyotoSakura" }).first()).toContainText(
    'import { kyotoSakura } from "@ggts-sh/core/data"',
  );
  await context.close();
});

test("CLI reference renders every implementation-owned option anchor", async ({ page }) => {
  await page.goto("/reference/cli?theme=light");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Command-line reference");
  for (const anchor of ["width", "height", "data", "max-marks", "version", "help"]) {
    await expect(page.locator(`#${anchor}`)).toBeVisible();
  }
  await expect(page.locator("#max-marks")).toContainText("--max-marks");
  await expectNoDocumentOverflow(page);
});

test("scale reference caps related examples in manifest order", async ({ page }) => {
  await page.goto("/reference/scales/x_log10");
  const links = page.locator(".example-list a");
  await expect(links).toHaveCount(8);
  expect(
    await links.evaluateAll((anchors) =>
      anchors.map((anchor) => new URL((anchor as HTMLAnchorElement).href).pathname),
    ),
  ).toEqual([
    "/examples/blank/axes-only",
    "/examples/blank/domain-expand",
    "/examples/boxplot/by-category",
    "/examples/boxplot/violin",
    "/examples/col/mixed-outlier-labels",
    "/examples/col/value-labels",
    "/examples/crossbar/boxes",
    "/examples/errorbar/caps",
  ]);
});

for (const chapter of [
  {
    group: "core grammar",
    path: "/guide/scales-guides",
    heading: "Scales and guides",
    evidence: "/examples/line/time-axis",
  },
  {
    group: "interaction",
    path: "/guide/interactions",
    heading: "Interactions",
    evidence: "/examples/interaction/linked-views",
  },
  {
    group: "production",
    path: "/guide/production",
    heading: "Production",
    evidence: "/reference/cli",
  },
] as const) {
  test(`${chapter.group} chapter keeps evidence and sequence navigation`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${chapter.path}?theme=light`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(chapter.heading);
    await expect(page.getByRole("navigation", { name: "On this page" }).first()).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Previous and next pages" })).toBeVisible();
    await expect(page.locator(`a[href$="${chapter.evidence}"]`).first()).toBeVisible();
    await expect(page.locator(".guide-code-classification")).toHaveCount(0);
    await expectNoDocumentOverflow(page);
  });
}

test("global search implements the combobox/listbox keyboard contract", async ({ page }) => {
  await page.goto("/docs?theme=light");
  await waitForHydration(page);
  const trigger = page.getByRole("button", { name: "Search documentation" }).first();
  await trigger.click();

  const dialog = page.getByRole("dialog", { name: "Search documentation" });
  const input = dialog.getByRole("combobox", { name: "Search docs" });
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-haspopup", "listbox");
  await expect(dialog.getByRole("listbox")).toHaveCount(0);
  await expect(dialog.getByRole("link", { name: "Getting started" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Getting started" })).not.toHaveAttribute(
    "role",
    "option",
  );

  await input.fill("scale-scheme-type");
  const options = dialog.getByRole("option");
  await expect(options.first()).toHaveAttribute("href", /\/guide\/errors#scale-scheme-type$/);
  await expect(input).toHaveAttribute("aria-expanded", "true");
  const listId = await dialog.getByRole("listbox", { name: "Results" }).getAttribute("id");
  await expect(input).toHaveAttribute("aria-controls", listId!);
  const firstId = await options.first().getAttribute("id");
  await expect(input).toHaveAttribute("aria-activedescendant", firstId!);
  await input.press("End");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await input.press("Home");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await expect(dialog.getByRole("status")).toContainText("result");

  await input.fill("no-such-ggsvelte-contract");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await expect(dialog.getByText("No matching documentation.", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Diagnostics" })).toBeVisible();
  await input.evaluate((element) => {
    (element as HTMLInputElement).setSelectionRange(4, 4);
  });
  await input.press("Home");
  await expect
    .poll(() => input.evaluate((element) => (element as HTMLInputElement).selectionStart))
    .toBe(0);
  await input.press("End");
  await expect
    .poll(() => input.evaluate((element) => (element as HTMLInputElement).selectionStart))
    .toBe("no-such-ggsvelte-contract".length);
  await input.press("Escape");
  await expect(trigger).toBeFocused();
});

test("search Enter follows the active focused result", async ({ page }) => {
  await page.goto("/docs?theme=light");
  await waitForHydration(page);
  await page.getByRole("button", { name: "Search documentation" }).first().click();
  const input = page.getByRole("combobox", { name: "Search docs" });
  await input.fill("tooltip");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/guide\/interactions#inspection$/);
});

test("global search preserves forced colors, reduced motion, and a clean console", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await page.goto("/docs?theme=light");
  await waitForHydration(page);
  await page.getByRole("button", { name: "Search documentation" }).first().click();
  const input = page.getByRole("combobox", { name: "Search docs" });
  await input.fill("GGPlot");
  await expect(page.getByRole("option").first()).toBeVisible();
  await expect(input).toBeFocused();
  expect(errors).toEqual([]);
});

test("global search is reachable from compact chrome and survives 200 percent zoom", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 800 });
  await page.goto("/docs?theme=light");
  await waitForHydration(page);
  const trigger = page.getByRole("button", { name: "Search documentation" });
  await expect(trigger).toBeVisible();
  await trigger.click();
  await page.getByRole("combobox", { name: "Search docs" }).fill("GGPlot");
  await expect(page.getByRole("option").first()).toContainText("GGPlot");
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  await expectNoDocumentOverflow(page);
});

test("mobile getting-started guide remains contained", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/guide/getting-started?theme=light");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Getting started");
  await expect(page.locator("pre code").first()).toBeVisible();
  await expectNoDocumentOverflow(page);
});

test("click-opened search uses modal motion when reduced motion is off", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/docs?theme=light");
  await waitForHydration(page);
  await page.getByRole("button", { name: "Search documentation" }).first().click();
  const dialog = page.locator("dialog.site-search");
  await expect(dialog).toBeVisible();
  const wide = await dialog.evaluate((el) => {
    const style = getComputedStyle(el);
    return { property: style.transitionProperty, transform: style.transform };
  });
  expect(wide.property).toMatch(/opacity/);
  expect(wide.property).toMatch(/transform/);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Search documentation" }).first().click();
  await expect(dialog).toBeVisible();
  const narrow = await dialog.evaluate((el) => getComputedStyle(el).transitionProperty);
  expect(narrow).toMatch(/opacity/);
  expect(narrow.split(",").some((part) => part.trim() === "transform")).toBe(false);
});
