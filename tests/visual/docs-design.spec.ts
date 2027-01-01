/**
 * The docs design system as a reader sees it: type, grounds, header, footer,
 * code surfaces, and the prompt callout, in light and dark mode at desktop and
 * mobile size.
 */
import { expect, test } from "@playwright/test";
import axe from "axe-core";

import { contrastRatio, relativeLuminance } from "./helpers/contrast";
import { settleVisualState } from "./helpers/deterministic";
import { waitForHydration } from "./helpers/hydration";
import { wcagViolations } from "./helpers/wcag";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 375, height: 812 },
] as const;
const THEMES = ["light", "dark"] as const;
const ROUTES = [
  "/",
  "/docs",
  "/guide/agents",
  "/guide/getting-started",
  "/guide/coming-from-ggplot2",
  "/guide/changelog",
  "/guide/errors",
  "/reference",
  "/reference/facets",
  "/reference/schema",
  "/reference/stats/bin",
  "/reference/cli",
  "/examples/point/scatter-color",
  "/examples",
  "/themes",
  "/palettes",
  "/roadmap",
] as const;

for (const viewport of VIEWPORTS) {
  for (const theme of THEMES) {
    const mode = `${theme} mode at ${viewport.name} size`;

    test(`docs pages have no WCAG AA violation in ${mode}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize(viewport);
      // An init script bypasses the CSP of the page.
      await page.addInitScript({ content: axe.source });
      for (const route of ROUTES) {
        await page.goto(`${route}?theme=${theme}`);
        await waitForHydration(page);
        const found = await wcagViolations(page);
        expect(found, `${route} ${JSON.stringify(found, null, 2)}`).toEqual([]);
      }
    });

    test(`every code color has a contrast of 5:1 in ${mode}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const seen = new Set<string>();
      for (const route of ["/guide/getting-started", "/guide/errors", "/reference/cli"]) {
        await page.goto(`${route}?theme=${theme}`);
        const colors = await page.locator("main pre code").evaluateAll((blocks) =>
          blocks.flatMap((block) => {
            let surface: Element | null = block;
            while (
              surface !== null &&
              getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)"
            ) {
              surface = surface.parentElement;
            }
            const paper = getComputedStyle(surface!).backgroundColor;
            return [block, ...block.querySelectorAll("span")].map(
              (node) => `${getComputedStyle(node).color}|${paper}`,
            );
          }),
        );
        for (const pair of colors) seen.add(pair);
      }
      // Plain code and at least four token colors.
      expect(seen.size).toBeGreaterThanOrEqual(5);
      for (const pair of seen) {
        const [ink, paper] = pair.split("|");
        expect(contrastRatio(ink!, paper!), pair).toBeGreaterThanOrEqual(5);
      }
    });

    test(`code tabs keep one height in ${mode}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/examples/point/scatter-color?theme=${theme}`);
      await waitForHydration(page);
      const panel = page.getByRole("tabpanel");
      const next = page.getByRole("heading", { name: "Details" });
      const height = (await panel.boundingBox())!.height;
      const top = await next.evaluate((node) => node.getBoundingClientRect().top + scrollY);
      for (const tab of await page.getByRole("tab").all()) {
        await tab.click();
        await expect(tab).toHaveAttribute("aria-selected", "true");
        expect((await panel.boundingBox())!.height).toBe(height);
        expect(await next.evaluate((node) => node.getBoundingClientRect().top + scrollY)).toBe(top);
      }
      // The specification is longer than the panel, and all of it is reachable.
      const code = panel.getByRole("region", { name: "Code example" });
      await code.evaluate((node) => {
        node.scrollTo(0, node.scrollHeight);
      });
      expect(await code.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
    });
  }
}

test("the page grounds are warm off-white and charcoal", async ({ page }) => {
  const ground = async (theme: string): Promise<string> => {
    await page.goto(`/docs?theme=${theme}`);
    return page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor);
  };
  const light = await ground("light");
  const [red, , blue] = light.match(/\d+/g)!.map(Number);
  expect(relativeLuminance(light)).toBeGreaterThan(0.9);
  expect(red!).toBeGreaterThan(blue!);
  expect(relativeLuminance(await ground("dark"))).toBeLessThan(0.02);
});

test("the site uses Inter and IBM Plex Mono, and the charts do not", async ({ page }) => {
  await page.goto("/guide/agents");
  const family = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((node) => getComputedStyle(node).fontFamily.split(",")[0]!.replaceAll('"', ""));
  expect(await family("main p")).toBe("Inter");
  expect(await family("header nav a")).toBe("Inter");
  expect(await family("main pre code")).toBe("IBM Plex Mono");
  expect(await family("main p code")).toBe("IBM Plex Mono");
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((face) => face.status === "loaded")
      .map((face) => face.family.replaceAll('"', ""));
  });
  expect(loaded).toContain("Inter");
  expect(loaded).toContain("IBM Plex Mono");

  await page.goto("/examples/point/scatter-color");
  await waitForHydration(page);
  await settleVisualState(page);
  expect(await family("main svg text")).toBe("Roboto Condensed");
});

test("no style changes the color of a visited link", async ({ page }) => {
  // Browsers do not report the visited color, so read the style rules.
  for (const route of ["/", "/docs", "/examples", "/themes", "/palettes", "/reference"]) {
    await page.goto(route);
    const visited = await page.evaluate(() => {
      const walk = (list: CSSRuleList): CSSRule[] =>
        [...list].flatMap((rule) =>
          "cssRules" in rule ? [rule, ...walk(rule.cssRules as CSSRuleList)] : [rule],
        );
      const all = [...document.styleSheets].flatMap((sheet) => walk(sheet.cssRules));
      const styles = all.filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule);
      return styles
        .filter((rule) => rule.selectorText.includes(":visited"))
        .map((rule) => rule.cssText);
    });
    expect(visited, route).toEqual([]);
    // A link with the default blue of the browser gets its default purple, too.
    const colors = await page
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => getComputedStyle(link).color));
    expect(colors, route).not.toContain("rgb(0, 0, 238)");
  }
});

test("site styles set no chart token on the page", async ({ page }) => {
  await page.goto("/themes");
  const tokens = await page.evaluate(() => {
    const names = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .flatMap((rule) => (rule instanceof CSSStyleRule ? [...rule.style] : []))
      .filter((name) => name.startsWith("--gg-"));
    const main = getComputedStyle(document.querySelector("main")!);
    return names.filter((name) => main.getPropertyValue(name) !== "");
  });
  expect(tokens).toEqual([]);
});

test("the search dialog has no WCAG AA violation", async ({ page }) => {
  await page.addInitScript({ content: axe.source });
  await page.goto("/docs");
  await waitForHydration(page);
  await page.getByRole("button", { name: "Search documentation" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox")).toBeFocused();
  // axe reads the colors of the final state.
  await dialog.evaluate((node) =>
    Promise.all(node.getAnimations().map((animation) => animation.finished)),
  );
  expect(await wcagViolations(page)).toEqual([]);
  await dialog.getByRole("combobox").fill("histogram");
  await expect(dialog.getByRole("option").first()).toBeVisible();
  expect(await wcagViolations(page)).toEqual([]);
});

test("the header shows the mark, the version, five tabs, and GitHub", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/docs");
  const header = page.getByRole("banner");
  const mark = header.getByRole("link", { name: "ggts home" }).locator("svg");
  expect(await mark.boundingBox()).toMatchObject({ width: 28, height: 28 });
  await expect(header.getByText("v1.0")).toBeVisible();
  await expect(header.getByRole("navigation", { name: "Primary" }).getByRole("link")).toHaveText([
    "Docs",
    "Gallery",
    "Themes",
    "Palettes",
    "Reference",
  ]);
  await expect(header.getByRole("link", { name: "GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/ggts-sh/ggts",
  );
  const icon = await page.locator('link[rel="icon"]').getAttribute("href");
  expect((await page.request.get(new URL(icon!, page.url()).href)).ok()).toBe(true);
});

test("the footer links to the project pages", async ({ page }) => {
  await page.goto("/docs");
  const footer = page.getByRole("contentinfo");
  for (const name of ["Changelog", "Roadmap", "llms.txt", "Schema"]) {
    const href = await footer.getByRole("link", { name, exact: true }).getAttribute("href");
    expect((await page.request.get(new URL(href!, page.url()).href)).ok(), name).toBe(true);
  }
});

test("the Changelog has the newest version first, and the Roadmap has four items in order", async ({
  page,
}) => {
  await page.goto("/docs");
  await page.getByRole("contentinfo").getByRole("link", { name: "Changelog" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Changelog");
  await expect(page.getByRole("article").getByRole("heading", { level: 2 })).toHaveText([
    "1.0.0",
    "0.65.0",
    "0.64.0",
    "All notes for 0.x",
  ]);
  await page.getByRole("link", { name: "ggsvelte is now ggts" }).click();
  await expect(page.getByRole("heading", { name: "ggsvelte is now ggts" })).toBeInViewport();

  await page.getByRole("contentinfo").getByRole("link", { name: "Roadmap" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roadmap");
  const items = page.getByRole("main").getByRole("listitem");
  await expect(items.getByRole("heading")).toHaveText([
    "Web Component, Vue, and Solid",
    "Color vision audit",
    "Online playground",
    "More grammar and schema",
  ]);
  await expect(page.getByRole("main")).not.toContainText(
    /\b20\d\d\b|\bQ[1-4]\b|\b(?:day|week|month|quarter|year)s?\b/i,
  );
});

test("wide code scrolls inside the article, and the copy control stays in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/guide/agents");
  const article = (await page.locator("main article").boundingBox())!;
  expect(article.width).toBeLessThanOrEqual(680);
  const block = page.locator("main pre").filter({ hasText: "curl --fail" });
  const copy = block.locator("..").getByRole("button", { name: "Copy code" });
  const before = await copy.boundingBox();
  await block.evaluate((node) => {
    node.scrollTo(node.scrollWidth, 0);
  });
  expect(await block.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
  expect(await copy.boundingBox()).toEqual(before);
  const box = (await block.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(article.x);
  expect(box.x + box.width).toBeLessThanOrEqual(article.x + article.width);
});

test("a prompt callout does not look like a command", async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/guide/agents");
  await waitForHydration(page);
  const prompt = page.getByRole("group", { name: "Agent prompt" });
  const text = prompt.getByText("Read node_modules/@ggts-sh/skill/SKILL.md");
  const look = (node: Element) => {
    let surface: Element | null = node;
    while (surface !== null && getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)") {
      surface = surface.parentElement;
    }
    return [getComputedStyle(node).fontFamily, getComputedStyle(surface!).backgroundColor];
  };
  const promptLook = await text.evaluate(look);
  const codeLook = await page.locator("main pre code").first().evaluate(look);
  expect(promptLook[0]).not.toBe(codeLook[0]);
  expect(promptLook[1]).not.toBe(codeLook[1]);

  await prompt.getByRole("button", { name: "Copy prompt" }).click();
  await expect(prompt.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await text.textContent());
});
