/** The homepage as a reader sees it, in light and dark mode at desktop and mobile size. */
import { expect, test, type Locator, type Page } from "@playwright/test";

import { contrastRatio } from "./helpers/contrast";
import { waitForHydration } from "./helpers/hydration";

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 375, height: 812 };
const LANGUAGES = ["R ggplot2", "React", "Svelte", "TypeScript", "Spec JSON"];
const LOAD_KYOTO = "Load interactive chart: Kyoto cherry blossoms";
const LOAD_PENGUINS = "Load interactive chart: Penguin flippers and body mass";

const section = (page: Page, name: string | RegExp): Locator => page.getByRole("region", { name });
const hero = (page: Page) => section(page, "ggplot2’s grammar of graphics, in TypeScript");
const transfer = (page: Page) => section(page, "From ggplot2 to TypeScript");

/** The position of each part of the page. A changed value means that the page moved. */
function layout(page: Page): Promise<string[]> {
  return page.locator("main section, main h2, footer").evaluateAll((parts) =>
    parts.map((part) => {
      const { top, height } = part.getBoundingClientRect();
      return `${part.tagName} ${String(top + scrollY)} ${String(height)}`;
    }),
  );
}

for (const size of [DESKTOP, MOBILE]) {
  const at = `at ${String(size.width)}px`;

  test(`the homepage shows its parts in order ${at}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "ggplot2’s grammar of graphics, in TypeScript",
    );
    await expect(page.locator("main").getByRole("heading", { level: 2 })).toHaveText([
      "From ggplot2 to TypeScript",
      "Themes",
      "Gallery",
      "Benchmarks",
    ]);
    await expect(hero(page).getByRole("link", { name: "Get started" })).toBeInViewport();
    await expect(hero(page).getByRole("button", { name: "Copy prompt" })).toBeInViewport();
    await expect(hero(page).locator("svg:visible", { hasText: "Kyoto" })).toBeInViewport();
    await expect(page.getByRole("tablist", { name: "Benchmark scenarios" })).not.toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });

  test(`a change of language does not move the page ${at}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    await waitForHydration(page);
    const tabs = transfer(page).getByRole("tab");
    await expect(tabs).toHaveText(LANGUAGES);
    await page.evaluate(() => document.fonts.ready);
    const before = await layout(page);
    for (const [index, marker] of [
      "theme_wsj()",
      "@ggts-sh/react",
      "@ggts-sh/svelte",
      "renderToSVGString",
      '"layers"',
    ].entries()) {
      await tabs.nth(index).click();
      await expect(transfer(page).getByRole("tabpanel")).toContainText(marker);
      expect(await layout(page), LANGUAGES[index]).toEqual(before);
    }
  });

  test(`the interactive charts keep the size of the static charts ${at}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await page.goto("/");
    await waitForHydration(page);
    await page.evaluate(() => document.fonts.ready);
    const before = await layout(page);
    for (const [area, name] of [
      [hero(page), LOAD_KYOTO],
      [transfer(page), LOAD_PENGUINS],
    ] as const) {
      const button = area.getByRole("button", { name });
      await button.focus();
      await expect(area.locator('.gg-plot-root[data-gg-ready="true"]')).toBeVisible({
        timeout: 60_000,
      });
      await expect(button).toHaveCount(0);
      // The button had the focus, so the plot receives it.
      await expect(area.locator(".gg-capture")).toBeFocused();
      expect(await layout(page), name).toEqual(before);
      await page.keyboard.press("ArrowRight");
      await expect(area.locator(".gg-tooltip")).toBeVisible();
    }
  });
}

test("the homepage loads no chart code before the reader uses a chart", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await waitForHydration(page);
  await page.waitForLoadState("networkidle");
  const chartCode = async () => {
    const sources = await Promise.all(
      scripts.map(async (url) => (await page.request.get(url)).text()),
    );
    return sources.some((source) => source.includes("gg-crosshair"));
  };
  expect(await chartCode()).toBe(false);
  await transfer(page).locator("svg:visible", { hasText: "penguins" }).hover();
  await expect(transfer(page).locator('.gg-plot-root[data-gg-ready="true"]')).toBeVisible({
    timeout: 60_000,
  });
  expect(await chartCode()).toBe(true);
});

test("Copy prompt copies a prompt for an agent", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await waitForHydration(page);
  await hero(page).getByRole("button", { name: "Copy prompt" }).click();
  await expect(hero(page).getByRole("status")).toHaveText("Copied");
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain("bun add --dev @ggts-sh/cli @ggts-sh/skill");
  expect(prompt).toContain("https://ggts.sh/schema/v1.json");
  expect(prompt).toContain("bunx ggts check chart.json");
});

test("the homepage gives another source if the browser refuses the copy", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        write: () => Promise.reject(new DOMException("Denied", "NotAllowedError")),
        writeText: () => Promise.reject(new DOMException("Denied", "NotAllowedError")),
      },
    });
  });
  await page.goto("/");
  await waitForHydration(page);
  await hero(page).getByRole("button", { name: "Copy prompt" }).click();
  await expect(hero(page).getByRole("status").getByRole("link")).toHaveAttribute(
    "href",
    "/guide/agents",
  );
  await transfer(page).getByRole("button", { name: "Copy code" }).click();
  await expect(transfer(page).getByRole("status")).toHaveText(
    "Clipboard unavailable. Text selected for manual copy.",
  );
});

test("four themes draw the same data and link to the themes page", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  const cards = section(page, "Themes").getByRole("listitem");
  await expect(cards).toHaveCount(4);
  await expect(cards.locator("strong")).toHaveText(["hrbr", "economist", "tufte", "dark"]);
  const facts = await cards.evaluateAll((items) =>
    items.map((item) => ({
      top: item.getBoundingClientRect().top,
      href: item.querySelector("a")!.getAttribute("href"),
      text: [...item.querySelectorAll("svg text")].map((node) => node.textContent),
      paper: getComputedStyle(item.querySelector("svg")!.parentElement!).backgroundColor,
    })),
  );
  for (const fact of facts) {
    expect(fact.top).toBe(facts[0]!.top);
    expect(fact.href).toBe("/themes");
    expect(fact.text).toEqual(facts[0]!.text);
  }
  expect(new Set(facts.map((fact) => fact.paper)).size).toBeGreaterThan(2);
});

for (const theme of ["light", "dark"] as const) {
  test(`gallery cards have a visible edge on the ${theme} page`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/?theme=${theme}`);
    const cards = section(page, "Gallery").getByRole("listitem");
    await expect(cards).toHaveCount(6);
    const colors = await cards.locator("a").evaluateAll((links) =>
      links.map((link) => ({
        edge: getComputedStyle(link).borderTopColor,
        width: getComputedStyle(link).borderTopWidth,
        page: getComputedStyle(document.body).backgroundColor,
      })),
    );
    for (const { edge, width, page: ground } of colors) {
      expect(width).not.toBe("0px");
      // WCAG 1.4.11: the edge of a control.
      expect(contrastRatio(edge, ground)).toBeGreaterThanOrEqual(3);
    }
    for (const image of await cards.locator("img").all()) {
      await image.scrollIntoViewIfNeeded();
      const box = (await image.boundingBox())!;
      const card = (await image.locator("xpath=ancestor::a").boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(card.y + card.height);
    }
  });

  test(`benchmark charts show no alternative text in ${theme} mode`, async ({ page }) => {
    await page.goto(`/?theme=${theme}`);
    await waitForHydration(page);
    const area = section(page, "Benchmarks");
    const tabs = area.getByRole("tab");
    await expect(tabs).toHaveText(["10k points", "1k points", "10k update", "30k line update"]);
    // The images load with the page, before the reader scrolls to them.
    await expect
      .poll(() =>
        area
          .locator("img:visible")
          .evaluateAll((images: HTMLImageElement[]) =>
            images.map((image) => image.complete && image.naturalWidth > 0),
          ),
      )
      .toEqual([true]);
    const paths = [
      "scatter-10k-mount",
      "scatter-1k-mount",
      "scatter-10k-update",
      "line-30k-update",
    ];
    for (const [index, path] of paths.entries()) {
      await tabs.nth(index).click();
      const chart = area.locator("img:visible");
      await expect(chart).toHaveCount(1);
      await expect(chart).toHaveAttribute(
        "src",
        new RegExp(`bench-core-${path}${theme === "dark" ? "-dark-site" : ""}\\.svg\\?v=`),
      );
      expect(await chart.getAttribute("loading")).not.toBe("lazy");
      for (const library of ["ggts", "LayerCake", "TanStack", "Unovis"]) {
        await expect(chart).toHaveAttribute("alt", new RegExp(`${library} [\\d.,]+ ms`));
      }
      await expect
        .poll(() =>
          chart.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0),
        )
        .toBe(true);
    }
    await tabs.first().focus();
    await tabs.first().press("End");
    await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
    await tabs.last().press("Home");
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
    await expect(area.getByRole("link", { name: "Benchmarks on GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/ggts-sh/ggts/tree/main/benchmarks/competitive",
    );
  });
}
