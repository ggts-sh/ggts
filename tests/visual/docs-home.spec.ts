/** The homepage as a reader sees it, in light and dark mode at desktop and mobile size. */
import { expect, test, type Locator, type Page } from "@playwright/test";

import { waitForHydration } from "./helpers/hydration";

const DESKTOP = { width: 1440, height: 900 };
const LAPTOP = { width: 1280, height: 800 };
const MOBILE = { width: 375, height: 812 };
const CANONICAL_STATEMENT =
  "ggts is a fast agent-native implementation of the grammar of graphics in TypeScript, inspired by ggplot2.";
const LANGUAGES = ["React", "Svelte", "TypeScript", "Spec JSON", "R ggplot2"];
/** The scripts of the homepage without the chart code, which has more than 1 MB. */
const SCRIPT_BUDGET = 300_000;

const section = (page: Page, name: string | RegExp): Locator => page.getByRole("region", { name });
const hero = (page: Page) => section(page, CANONICAL_STATEMENT);
const transfer = (page: Page) => section(page, "One chart in five languages");

/** The position of each part of the page. A changed value means that the page moved. */
function layout(page: Page): Promise<string[]> {
  return page.locator("main section, main h2, footer").evaluateAll((parts) =>
    parts.map((part) => {
      const { top, height } = part.getBoundingClientRect();
      return `${part.tagName} ${String(top + scrollY)} ${String(height)}`;
    }),
  );
}

interface ChartPartBoxes {
  title: { x: number; y: number; width: number; height: number };
  panel: { x: number; y: number; width: number; height: number };
  xLabel: { x: number; y: number; width: number; height: number };
}

function measureChartParts(area: Locator): Promise<ChartPartBoxes> {
  return area
    .locator("svg:visible")
    .first()
    .evaluate((svg) => {
      const rect = (el: Element | null, name: string) => {
        if (el === null) throw new Error(`Missing chart element: ${name}`);
        const box = el.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      };
      return {
        title: rect(svg.querySelector("text.gg-title"), ".gg-title"),
        panel: rect(svg.querySelector("g.gg-panel"), ".gg-panel"),
        xLabel: rect(
          svg.querySelector("text.gg-axis-title:not([transform])"),
          "x-axis .gg-axis-title",
        ),
      };
    });
}

function expectBoxesWithinOnePx(
  before: ChartPartBoxes,
  after: ChartPartBoxes,
  label: string,
): void {
  for (const part of ["title", "panel", "xLabel"] as const) {
    for (const edge of ["x", "y", "width", "height"] as const) {
      expect(
        Math.abs(after[part][edge] - before[part][edge]),
        `${label} ${part}.${edge} shifted from ${String(before[part][edge])} to ${String(after[part][edge])}`,
      ).toBeLessThan(1);
    }
  }
}

for (const theme of ["light", "dark"] as const) {
  for (const size of [LAPTOP, DESKTOP, MOBILE]) {
    const at = `at ${String(size.width)}px in ${theme} mode`;

    test(`the homepage shows its parts in order ${at}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto(`/?theme=${theme}`);
      const html = await (await page.request.get("/")).text();
      expect(html).not.toMatch(/ggplot2['’]s/i);
      expect(html).not.toContain("From ggplot2 to TypeScript");
      expect(html).not.toContain("draws fast SVG");
      expect(html).not.toContain("checks the JSON specs that agents write");

      await expect(page.getByRole("heading", { level: 1 })).toHaveText(CANONICAL_STATEMENT);
      await expect(page.locator("main").getByRole("heading", { level: 2 })).toHaveText([
        "One chart in five languages",
        "Themes",
        "Gallery",
        "Benchmarks",
      ]);
      await expect(hero(page).getByRole("link", { name: "Get started" })).toBeInViewport();
      await expect(hero(page).getByRole("button", { name: "Copy prompt" })).toBeInViewport();
      await expect(
        hero(page).locator(".interactive-chart svg:visible", { hasText: "Kyoto" }),
      ).toBeInViewport();
      await expect(page.getByRole("tablist", { name: "Benchmark scenarios" })).not.toBeInViewport();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    });

    test(`a change of language does not move the page ${at}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto(`/?theme=${theme}`);
      await waitForHydration(page);
      const tabs = transfer(page).getByRole("tab");
      await expect(tabs).toHaveText(LANGUAGES);
      await page.evaluate(() => document.fonts.ready);
      const before = await layout(page);
      for (const [index, marker] of [
        "@ggts-sh/react",
        "@ggts-sh/svelte",
        "renderToSVGString",
        '"layers"',
        "theme_minimal()",
      ].entries()) {
        await tabs.nth(index).click();
        await expect(transfer(page).getByRole("tabpanel")).toContainText(marker);
        expect(await layout(page), LANGUAGES[index]).toEqual(before);
      }
    });
  }
}

for (const size of [DESKTOP, MOBILE]) {
  const at = `at ${String(size.width)}px`;

  test(`the interactive charts keep focus and layout on keyboard load ${at}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await page.goto("/");
    await waitForHydration(page);
    await page.evaluate(() => document.fonts.ready);
    const before = await layout(page);
    for (const [area, plot] of [
      [hero(page), "Kyoto cherry-blossom full-bloom date, 812 to 2026"],
      [transfer(page), "Palmer penguin body mass and flipper length"],
    ] as const) {
      const button = area.getByRole("button", { name: /^Load interactive chart/ });
      await button.focus();
      await expect(area.getByRole("group", { name: plot })).toBeFocused({ timeout: 60_000 });
      await expect(button).toHaveCount(0);
      expect(await layout(page), plot).toEqual(before);
      await page.keyboard.press("ArrowRight");
      await expect(area.getByRole("tooltip")).toBeVisible();
    }
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const size of [LAPTOP, DESKTOP, MOBILE]) {
    test(`hover hydration shifts inner SVG elements by under 1px at ${String(size.width)}px in ${theme} mode`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.setViewportSize(size);
      await page.goto(`/?theme=${theme}`);
      await waitForHydration(page);
      await page.evaluate(() => document.fonts.ready);
      for (const [label, area] of [
        ["kyoto", hero(page)],
        ["penguins", transfer(page)],
      ] as const) {
        const chart = area.locator(".interactive-chart");
        await page.mouse.move(0, 0);
        await chart.scrollIntoViewIfNeeded();
        await expect(chart.locator(".static")).toHaveCount(1);
        const before = await measureChartParts(chart);
        await chart.hover();
        await expect(chart.locator('.gg-plot-root[data-gg-ready="true"]')).toHaveCount(1, {
          timeout: 60_000,
        });
        await expect(chart.locator(".static")).toHaveCount(0);
        const after = await measureChartParts(chart);
        expectBoxesWithinOnePx(before, after, `${label}@${String(size.width)}-${theme}`);
      }
    });
  }
}

for (const theme of ["light", "dark"] as const) {
  for (const viewport of [LAPTOP, DESKTOP]) {
    test(`Kyoto hero renders full-width Tufte fidelity at ${String(viewport.width)}px in ${theme} mode`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/?theme=${theme}`);
      await page.evaluate(() => document.fonts.ready);
      const svg = hero(page).locator(".interactive-chart svg:visible").first();
      const metrics = await svg.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const text = [...node.querySelectorAll("text")].map((el) => el.textContent ?? "");
        const dottedRules = [...node.querySelectorAll("line")].filter(
          (line) => line.getAttribute("stroke-dasharray") !== null,
        ).length;
        const openRings = [...node.querySelectorAll("circle")].filter(
          (circle) => circle.getAttribute("fill") === "none",
        ).length;
        return { width: box.width, height: box.height, text, dottedRules, openRings };
      });
      expect(metrics.width / metrics.height).toBeGreaterThanOrEqual(2.3);
      expect(metrics.dottedRules).toBeGreaterThanOrEqual(2);
      expect(metrics.openRings).toBeGreaterThanOrEqual(2);
      const joined = metrics.text.join(" | ");
      for (const token of ["Apr 5", "Apr 15", "Apr 25", "median", "1323", "1409", "2023"]) {
        expect(joined).toContain(token);
      }
      expect(joined).toContain("Kyoto cherry-blossom full-bloom date");
    });
  }
}

for (const viewport of [LAPTOP, DESKTOP]) {
  test(`Penguins panel keeps balanced proportions at ${String(viewport.width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const panel = transfer(page).locator("svg:visible .gg-panel").first();
    const box = (await panel.boundingBox())!;
    expect(box.width / box.height).toBeGreaterThanOrEqual(1.25);
  });
}

test("Penguins chart adapts to dark mode without a white slab", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/?theme=dark");
  const paper = await transfer(page)
    .locator("svg:visible .gg-paper")
    .first()
    .evaluate((node) => getComputedStyle(node).fill);
  expect(paper).not.toBe("rgb(255, 255, 255)");
});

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
  await transfer(page).locator(".interactive-chart svg:visible", { hasText: "penguin" }).hover();
  await expect(
    transfer(page).getByRole("group", { name: "Palmer penguin body mass and flipper length" }),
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
  await expect(cards.locator("strong")).toHaveText(["economist", "tufte", "hrbr", "dark"]);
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
  test(`gallery tiles are chart-only links with quiet hairlines on the ${theme} page`, async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/?theme=${theme}`);
    const cards = section(page, "Gallery").getByRole("listitem");
    await expect(cards).toHaveCount(6);
    await expect(cards.locator("strong")).toHaveCount(0);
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
    const tiles = await cards.locator("a").evaluateAll((links) =>
      links.map((link) => ({
        edge: getComputedStyle(link).borderTopColor,
        width: getComputedStyle(link).borderTopWidth,
        label: link.getAttribute("aria-label") ?? "",
        href: link.getAttribute("href") ?? "",
      })),
    );
    for (const tile of tiles) {
      expect(tile.width).toBe("1px");
      expect(tile.edge).toBe(tokens.line);
      expect(tile.edge).not.toBe(tokens.controlLine);
      expect(tile.label.length).toBeGreaterThan(0);
      expect(tile.href).not.toContain("boxplot/violin");
      expect(tile.href).not.toContain("sf/labels");
    }
    for (const image of await cards.locator("img").all()) {
      await image.scrollIntoViewIfNeeded();
      const box = (await image.boundingBox())!;
      const card = (await image.locator("xpath=ancestor::a").boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(card.y + card.height + 0.5);
    }
  });

  test(`benchmark charts show no alternative text in ${theme} mode`, async ({ page }) => {
    await page.goto(`/?theme=${theme}`);
    await waitForHydration(page);
    const area = section(page, "Benchmarks");
    const bodyBg = await page
      .locator("body")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    const bandBg = await area.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bandBg).not.toBe(bodyBg);
    await expect(
      area.getByRole("heading", { level: 3, name: "When another library fits better" }),
    ).toBeVisible();
    const tabs = area.getByRole("tab");
    await expect(tabs).toHaveText(["10k points", "1k points", "10k update", "30k line update"]);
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

for (const theme of ["light", "dark"] as const) {
  for (const viewport of [DESKTOP, LAPTOP, MOBILE]) {
    test(`benchmark charts never upscale past 1.0x intrinsic width and tabs align at ${viewport.width}px in ${theme} mode`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/?theme=${theme}`);
      await waitForHydration(page);
      const area = section(page, "Benchmarks");
      const tablistWidth = (await area.getByRole("tablist").boundingBox())!.width;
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
        if (viewport.width > MOBILE.width) {
          expect(Math.abs(tablistWidth - metrics.renderedWidth)).toBeLessThanOrEqual(1);
        }
        expect(
          Math.abs(
            metrics.renderedWidth / metrics.renderedHeight -
              metrics.intrinsicWidth / metrics.intrinsicHeight,
          ),
        ).toBeLessThan(0.02);
      }
    });
  }
}
