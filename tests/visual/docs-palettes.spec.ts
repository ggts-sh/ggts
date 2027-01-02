import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";

import { waitForHydration } from "./helpers/hydration";
import { countScriptBytes } from "./helpers/scripts";
import { wcagViolations } from "./helpers/wcag";

const WIDTHS = [375, 768, 1024, 1280, 1600] as const;
const DESKTOP = { width: 1440, height: 900 };
const LAPTOP = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 812 };

const list = (page: Page, name = "Palettes") => page.getByRole("group", { name, exact: true });
const row = (page: Page, name: string) =>
  page.getByRole("radio", { name: new RegExp(String.raw`^${name} (?:\d+ colors|[A-Z])`) });
const preview = (page: Page) => page.getByRole("region", { name: "Preview" });
const status = (page: Page) => page.getByRole("status").filter({ hasText: /^\s*Preview:/ });

async function open(page: Page, route: string, viewport = DESKTOP): Promise<void> {
  await page.setViewportSize(viewport);
  await page.goto(route);
  await waitForHydration(page);
}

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

test("the chart stays beside the list on a desktop", async ({ page }) => {
  await open(page, "/palettes");
  const header = (await page.getByRole("banner").boundingBox())!;
  for (const name of ["Observable 10", "Tableau 20", "turkuS"]) {
    await row(page, name).evaluate((node) => {
      node.scrollIntoView({ block: "end" });
    });
    const rows = (await list(page).boundingBox())!;
    const chart = (await preview(page).boundingBox())!;
    expect(chart.x, name).toBeGreaterThanOrEqual(rows.x + rows.width);
    expect(chart.y, name).toBeGreaterThanOrEqual(header.height);
    expect(chart.y, name).toBeLessThan(DESKTOP.height / 2);
  }
});

test("a pointer selects a palette when it rests, not when it moves", async ({ page }) => {
  await page.clock.install();
  await open(page, "/palettes");
  await expect(status(page)).toContainText("Observable 10, 10 colors");
  await status(page).evaluate((node) => {
    const changes: string[] = [];
    Object.assign(globalThis, { changes });
    new MutationObserver(() => {
      changes.push(node.textContent);
    }).observe(node, { characterData: true, childList: true, subtree: true });
  });
  const changes = () =>
    page.evaluate(() => (globalThis as unknown as { changes: string[] }).changes);
  const first = (await list(page).getByRole("listitem").first().boundingBox())!;
  const x = first.x + 200;

  // A fast pass, and a slow pass with a movement every 40 ms. The test controls the
  // clock, so a busy machine does not turn a movement into a rest.
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.mouse.move(x, first.y + 5);
  await page.mouse.move(x, first.y + 5 * first.height, { steps: 25 });
  for (let y = first.y + 5 * first.height; y > first.y - 20; y -= 8) {
    await page.mouse.move(x, y);
    await page.clock.runFor(40);
  }
  await page.clock.runFor(400);
  expect(await changes()).toEqual([]);
  await page.clock.resume();

  await list(page).getByText("Colorblind", { exact: true }).hover();
  await expect(status(page)).toContainText("Colorblind, 8 colors, colorblind-safe");
  await expect(preview(page).getByRole("heading", { name: "Colorblind" })).toBeVisible();
  await expect(preview(page).locator("svg [fill='#E69F00' i]").first()).toBeVisible();
  // Hover previews without mutating the pinned radio input.
  await expect(row(page, "Observable 10")).toBeChecked();
  await expect(row(page, "Colorblind")).not.toBeChecked();

  // Moving the pointer into the preview pane restores the pinned palette.
  const box = (await preview(page).boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 100, { steps: 20 });
  await expect(status(page)).toContainText("Observable 10, 10 colors");
  await expect(row(page, "Observable 10")).toBeChecked();

  // Clicking pins Economist; hovering Colorblind then moving to preview preserves Economist.
  await list(page).getByText("Economist", { exact: true }).click();
  await expect(row(page, "Economist")).toBeChecked();
  await list(page).getByText("Colorblind", { exact: true }).hover();
  await expect(status(page)).toContainText("Colorblind, 8 colors, colorblind-safe");
  await expect(row(page, "Economist")).toBeChecked();
  await expect(row(page, "Colorblind")).not.toBeChecked();
  await page.mouse.move(box.x + 100, box.y + 100, { steps: 20 });
  await expect(status(page)).toContainText("Economist, 9 colors");
  await expect(row(page, "Economist")).toBeChecked();

  // Scrolling the page under the pointer keeps the pinned palette.
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(500);
  await expect(status(page)).toContainText("Economist, 9 colors");
  await expect(row(page, "Economist")).toBeChecked();
});

test("palettes removes filler copy and exposes all 25 colorblind-safe palettes and empty-state reset", async ({
  page,
}) => {
  await open(page, "/palettes");
  const body = await page.locator("body").textContent();
  expect(body).not.toContain("gives each group a color");
  expect(body).not.toContain("on the roadmap");

  await page.getByRole("checkbox", { name: "Colorblind-safe" }).check();
  await expect(list(page).getByRole("radio")).toHaveCount(25);
  await expect(row(page, "Paul Tol")).toBeVisible();
  await expect(row(page, "actonS")).toBeVisible();
  await expect(row(page, "turkuS")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search" }).fill("no-such-palette");
  await expect(list(page).getByRole("radio")).toHaveCount(0);
  await expect(page.getByText("No palettes match this filter.")).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(list(page).getByRole("radio")).toHaveCount(47);

  await open(page, "/palettes/ramps");
  await page.getByRole("searchbox", { name: "Search" }).fill("no-such-ramp");
  await expect(list(page, "Ramps").getByRole("radio")).toHaveCount(0);
  await expect(page.getByText("No ramps match this filter.")).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(list(page, "Ramps").getByRole("radio")).toHaveCount(59);
});

test("preview transitions from static to live with sub-pixel shift and fits 720-768px viewports without clipping", async ({
  page,
}) => {
  const aspectOf = (viewBox: string | null): number => {
    const [, , w, h] = (viewBox ?? "").trim().split(/\s+/).map(Number);
    return w !== undefined && h !== undefined && h > 0 ? w / h : 0;
  };

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
  ]) {
    await open(page, "/palettes", viewport);
    const staticSvg = preview(page).locator(".chart svg").first();
    await expect(staticSvg).toBeVisible();
    const before = (await staticSvg.boundingBox())!;
    const beforeAspect = aspectOf(await staticSvg.getAttribute("viewBox"));

    await page.getByRole("checkbox", { name: "Reverse" }).evaluate((element) => {
      (element as HTMLElement).focus({ preventScroll: true });
    });
    const livePlot = preview(page).locator('.gg-plot-root[data-gg-ready="true"]');
    await expect(livePlot).toBeVisible();
    const liveSvg = livePlot.locator("svg").first();
    const after = (await liveSvg.boundingBox())!;
    const afterAspect = aspectOf(await liveSvg.getAttribute("viewBox"));
    expect(Math.abs(after.width - before.width)).toBeLessThan(1);
    expect(Math.abs(after.height - before.height)).toBeLessThan(1);
    expect(Math.abs(after.x - before.x)).toBeLessThan(1);
    expect(Math.abs(after.y - before.y)).toBeLessThan(1);
    expect(Math.abs(afterAspect - beforeAspect)).toBeLessThan(0.01);
  }

  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1280, height: 768 },
    { width: 1024, height: 720 },
    { width: 1024, height: 768 },
  ]) {
    for (const [route, reverse] of [
      ["/palettes", false],
      ["/palettes/ramps?scheme=roma", true],
    ] as const) {
      await open(page, route, viewport);
      if (reverse) await page.getByRole("checkbox", { name: "Reverse" }).check();
      const aside = page.locator("aside");
      const code = preview(page).getByRole("code");
      await expect(code).toBeVisible();
      await aside.scrollIntoViewIfNeeded();
      const label = `${route} ${String(viewport.width)}x${String(viewport.height)}`;
      const hasNestedOverflow = await aside.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
      expect(hasNestedOverflow, `${label} aside nested scroll`).toBe(false);
      const asideBox = (await aside.boundingBox())!;
      const codeBox = (await code.boundingBox())!;
      expect(codeBox.y + codeBox.height, label).toBeLessThanOrEqual(viewport.height);
      expect(codeBox.y + codeBox.height, label).toBeLessThanOrEqual(
        asideBox.y + asideBox.height + 1,
      );
      const note = preview(page).locator(".note");
      if ((await note.count()) > 0) {
        const noteBox = (await note.boundingBox())!;
        expect(noteBox.y + noteBox.height, label).toBeLessThanOrEqual(viewport.height);
        expect(noteBox.y + noteBox.height, label).toBeLessThanOrEqual(
          asideBox.y + asideBox.height + 1,
        );
      }
    }
  }
});

test("the keyboard selects a palette, and the chart and the code follow", async ({ page }) => {
  await open(page, "/palettes");
  await page.getByRole("checkbox", { name: "Colorblind-safe" }).focus();
  await page.keyboard.press("Tab");
  await expect(row(page, "Observable 10")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(row(page, "Ipsum")).toBeChecked();
  await expect(status(page)).toContainText("Ipsum, 9 colors");

  const code = preview(page).getByRole("code");
  await expect(code).toContainText('<ScaleFillDiscrete scheme="ipsum" />');
  const bars = preview(page).locator(".gg-marks rect");
  await expect(bars).toHaveCount(9);
  const top = await bars.first().getAttribute("fill");
  const bottom = await bars.last().getAttribute("fill");
  await page.getByRole("checkbox", { name: "Reverse" }).check();
  await expect(code).toContainText('<ScaleFillDiscrete scheme="ipsum" reverse />');
  await expect(bars.first()).toHaveAttribute("fill", bottom!);
  await expect(bars.last()).toHaveAttribute("fill", top!);
  await page.getByRole("checkbox", { name: "Dark paper" }).check();
  await expect(preview(page).locator(".gg-paper")).toHaveAttribute("fill", /#16181d/);
});

test("the ramps are a tab of the Palettes page with an address of their own", async ({ page }) => {
  await open(page, "/palettes");
  const palettes = page.getByRole("tab", { name: "Categorical" });
  const ramps = page.getByRole("tab", {
    name: "Sequential, diverging, multi-sequential, and cyclic",
  });
  await expect(palettes).toHaveAttribute("aria-selected", "true");
  await palettes.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/\/palettes\/ramps$/);
  await expect(ramps).toBeFocused();
  await expect(ramps).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tabpanel", { name: "Sequential, diverging, multi-sequential, and cyclic" }),
  ).toBeVisible();
  await expect(list(page, "Ramps").getByRole("radio")).toHaveCount(59);
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/\/palettes$/);
  await expect(list(page).getByRole("radio")).toHaveCount(47);

  const response = await page.goto("/palettes/ramps");
  expect(response?.status()).toBe(200);
  await waitForHydration(page);
  await expect(ramps).toHaveAttribute("aria-selected", "true");
  await page.getByRole("combobox", { name: "Type" }).selectOption("Cyclic");
  await expect(list(page, "Ramps").getByRole("radio")).toHaveCount(5);
  await row(page, "romaO").click();
  await expect(status(page)).toContainText("romaO, Cyclic");
  await expect(preview(page).getByText("Direction of the slope")).toBeVisible();
  await expect(preview(page).getByRole("code")).toContainText(
    '<ScaleFillContinuous scheme="romaO" domain={[0, 360]} />',
  );
});

test("the address selects a palette, also without a new page", async ({ page }) => {
  await open(page, "/palettes?scheme=tableau_colorblind");
  await expect(row(page, "Tableau Color Blind")).toBeChecked();
  await expect(row(page, "Tableau Color Blind")).toBeInViewport();
  await expect(status(page)).toContainText("Tableau Color Blind");

  // A link in the page keeps the component.
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = "/palettes?scheme=pander";
    link.textContent = "Pander link";
    document.body.append(link);
  });
  await page.getByRole("link", { name: "Pander link" }).click();
  await expect(row(page, "Pander")).toBeChecked();

  // The last row: the chart is still below the header.
  await open(page, "/palettes/ramps?scheme=vikO");
  await expect(row(page, "vikO")).toBeChecked();
  await expect(row(page, "vikO")).toBeInViewport();
  await expect(preview(page).getByText("Direction of the slope")).toBeVisible();
  const header = (await page.getByRole("banner").boundingBox())!;
  expect((await preview(page).boundingBox())!.y).toBeGreaterThanOrEqual(header.height);
});

test("the chart opens below the selected row on a phone, and the row does not move", async ({
  page,
}) => {
  await open(page, "/palettes", PHONE);
  await expect(preview(page)).toHaveCount(0);
  await row(page, "Observable 10").click();
  await expect(preview(page).locator(".gg-marks rect")).toHaveCount(10);

  const next = row(page, "Economist");
  await next.scrollIntoViewIfNeeded();
  const before = (await next.boundingBox())!;
  await next.click();
  await expect(preview(page).locator(".gg-marks rect")).toHaveCount(9);
  const after = (await next.boundingBox())!;
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(2);
  expect((await preview(page).boundingBox())!.y).toBeGreaterThan(after.y);
});

test("the palettes page loads the chart code when the reader uses the list", async ({ page }) => {
  const loaded = countScriptBytes(page);
  await open(page, "/palettes");
  await expect(preview(page).getByText("Rotherhithe").last()).toBeVisible();
  await page.waitForLoadState("networkidle");
  // The chart code has more than 1 MB.
  expect(await loaded()).toBeLessThan(400_000);
  await row(page, "Economist").click();
  await expect(preview(page).getByRole("group", { name: /Economist/ })).toBeVisible();
  expect(await loaded()).toBeGreaterThan(1_000_000);
});

for (const mode of ["light", "dark"]) {
  for (const viewport of [DESKTOP, LAPTOP, PHONE]) {
    test(`the palettes pages have no WCAG AA violation at ${String(viewport.width)}px in ${mode} mode`, async ({
      page,
    }) => {
      await page.addInitScript({ content: axe.source });
      for (const [route, name] of [
        ["/palettes", "Economist"],
        ["/palettes/ramps", "roma"],
      ] as const) {
        await open(page, `${route}?theme=${mode}`, viewport);
        await row(page, name).click();
        await expect(preview(page).getByRole("group", { name: new RegExp(name) })).toBeVisible();
        expect(await wcagViolations(page), route).toEqual([]);
      }
    });
  }
}

for (const mode of ["light", "dark"] as const) {
  test(`palettes has no horizontal overflow at all five widths in ${mode} mode`, async ({
    page,
  }) => {
    for (const route of ["/palettes", "/palettes/ramps"]) {
      await page.goto(`${route}?theme=${mode}`);
      await waitForHydration(page);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: width === 375 ? 812 : 800 });
        await page.waitForFunction(
          () => document.documentElement.scrollWidth <= window.innerWidth,
          undefined,
          { timeout: 10_000 },
        );
      }
    }
  });
}
