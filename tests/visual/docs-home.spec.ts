/** The homepage as a reader sees it, in light and dark mode at desktop and mobile size. */
import { expect, test, type Locator, type Page } from "@playwright/test";

import { waitForHydration } from "./helpers/hydration";

const DESKTOP = { width: 1440, height: 900 };
const LAPTOP = { width: 1280, height: 800 };
const MOBILE = { width: 375, height: 812 };
const LANGUAGES = ["R ggplot2", "React", "Svelte", "TypeScript", "Spec JSON"];
/** The scripts of the homepage without the chart code, which has more than 1 MB. */
const SCRIPT_BUDGET = 300_000;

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
      "theme_minimal()",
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
    for (const [area, plot] of [
      [hero(page), "Date of full bloom of the Kyoto cherry trees, 812 to 2026"],
      [transfer(page), "Heavier penguins have longer flippers"],
    ] as const) {
      const button = area.getByRole("button", { name: /^Load interactive chart/ });
      await button.focus();
      // The button had the focus, so the plot receives it.
      await expect(area.getByRole("group", { name: plot })).toBeFocused({ timeout: 60_000 });
      await expect(button).toHaveCount(0);
      expect(await layout(page), plot).toEqual(before);
      await page.keyboard.press("ArrowRight");
      await expect(area.getByRole("tooltip")).toBeVisible();
    }
  });
}

test("the homepage loads the chart code when the reader points at a chart", async ({ page }) => {
  const sizes: Promise<number>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script")
      sizes.push(response.body().then((body) => body.length));
  });
  const loaded = async () => (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0);
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await waitForHydration(page);
  await page.waitForLoadState("networkidle");
  expect(await loaded()).toBeLessThan(SCRIPT_BUDGET);
  await transfer(page).locator("svg:visible", { hasText: "penguins" }).hover();
  await expect(
    transfer(page).getByRole("group", { name: "Heavier penguins have longer flippers" }),
  ).toBeVisible({ timeout: 60_000 });
  expect(await loaded()).toBeGreaterThan(SCRIPT_BUDGET);
});

test("Copy prompt copies a prompt for an agent", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await waitForHydration(page);
  await hero(page).getByRole("button", { name: "Copy prompt" }).click();
  await expect(hero(page).getByRole("status")).toHaveText("Copied");
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt.trim().split("\n")).toHaveLength(4);
  expect(prompt).toContain("https://ggts.sh/llms.txt");
  expect(prompt).toContain("package.json");
  expect(prompt).not.toMatch(/\bbun\b/i);
  expect(prompt).not.toContain("node_modules");
  expect(prompt).not.toContain("v1.json");
  expect(prompt).not.toMatch(/ggplot2['’]s/i);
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
  test(`gallery cards use quiet hairline borders on the ${theme} page`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/?theme=${theme}`);
    const cards = section(page, "Gallery").getByRole("listitem");
    await expect(cards).toHaveCount(6);
    const tokens = await page.evaluate(() => {
      const probe = (name: string) => {
        const el = document.createElement("div");
        el.style.borderTopColor = `var(${name})`;
        document.body.append(el);
        const color = getComputedStyle(el).borderTopColor;
        el.remove();
        return color;
      };
      return { line: probe("--site-line"), controlLine: probe("--site-control-line") };
    });
    const borders = await cards.locator("a").evaluateAll((links) =>
      links.map((link) => ({
        edge: getComputedStyle(link).borderTopColor,
        width: getComputedStyle(link).borderTopWidth,
      })),
    );
    for (const { edge, width } of borders) {
      expect(width).toBe("1px");
      expect(edge).toBe(tokens.line);
      expect(edge).not.toBe(tokens.controlLine);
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
      await expectLoadedImage(chart);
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

async function expectLoadedImage(chart: Locator): Promise<void> {
  await expect
    .poll(() =>
      chart.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0),
    )
    .toBe(true);
}

for (const viewport of [DESKTOP, LAPTOP]) {
  test(`benchmark charts never upscale past 1.0x intrinsic width at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await waitForHydration(page);
    const area = section(page, "Benchmarks");
    const tabs = area.getByRole("tab");
    const tabCount = await tabs.count();
    for (let index = 0; index < tabCount; index++) {
      await tabs.nth(index).click();
      const chart = area.locator("img.bench-chart-img:visible");
      await expect(chart).toHaveCount(1);
      await chart.scrollIntoViewIfNeeded();
      await expectLoadedImage(chart);
      const metrics = await chart.evaluate((image: HTMLImageElement) => {
        const rect = image.getBoundingClientRect();
        return {
          renderedWidth: rect.width,
          renderedHeight: rect.height,
          intrinsicWidth: Number(image.getAttribute("width")),
          intrinsicHeight: Number(image.getAttribute("height")),
          naturalWidth: image.naturalWidth,
        };
      });
      expect(metrics.intrinsicWidth).toBe(metrics.naturalWidth);
      expect(metrics.renderedWidth).toBeLessThanOrEqual(metrics.intrinsicWidth + 0.5);
      expect(
        Math.abs(
          metrics.renderedWidth / metrics.renderedHeight -
            metrics.intrinsicWidth / metrics.intrinsicHeight,
        ),
      ).toBeLessThan(0.02);
    }
  });
}
