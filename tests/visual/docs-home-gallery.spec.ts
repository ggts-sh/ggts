import { expect, test, type Page } from "@playwright/test";

import { INTERNAL_GALLERY_FIXTURES } from "../../apps/docs/src/lib/catalog/gallery.js";
import { EXAMPLE_TASKS, EXAMPLES } from "../../examples/manifest.js";
import { waitForHydration } from "./helpers/hydration";

const PUBLIC_EXAMPLES = EXAMPLES.filter((example) => !INTERNAL_GALLERY_FIXTURES.has(example.id));

for (const [route, name] of [
  ["/", "Load interactive chart: Kyoto cherry blossoms"],
  ["/examples/interactions/inspection", "Load interactive chart"],
] as const) {
  test(`${route} chart load waits for page hydration`, async ({ page }) => {
    let releaseBootstrap!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      releaseBootstrap = resolve;
    });
    await page.route("**/_app/immutable/entry/*.js", async (request) => {
      await bootstrap;
      await request.continue();
    });
    await page.goto(route, { waitUntil: "commit" });
    const button = page.getByRole("button", { name });
    try {
      await expect(button).toBeDisabled();
    } finally {
      releaseBootstrap();
    }
    // waitForHydration relies on this marker being absent from the served HTML.
    expect(await (await page.request.get(route)).text()).not.toContain("svelte-announcer");
    await waitForHydration(page);
    await expect(button).toBeEnabled();
    await button.click();
    await expect(page.locator('.gg-plot-root[data-gg-ready="true"]')).toHaveCount(1, {
      timeout: 60_000,
    });
  });
}

const cards = (page: Page) => page.getByRole("main").getByRole("listitem").getByRole("link");
const MAPS = PUBLIC_EXAMPLES.filter((example) => example.task === "Maps").length;
const task = (page: Page, name: string) =>
  page.getByRole("group", { name: "Task" }).getByRole("button", { name });

test("the gallery shows each public example one time, purged of internal fixtures and removed intro subtitle", async ({
  page,
}) => {
  await page.goto("/examples");
  await expect(cards(page)).toHaveCount(PUBLIC_EXAMPLES.length);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([...EXAMPLE_TASKS]);
  await expect(page.getByText("Some also have React code.")).toHaveCount(0);
  // Secondary DOM-text checks; the structural fixture guard is the href loop below.
  await expect(page.getByText(/No data to display/i)).toHaveCount(0);
  await expect(page.getByText(/at index thumbnail size/i)).toHaveCount(0);
  await expect(page.getByText(/layout specimen/i)).toHaveCount(0);
  for (const name of EXAMPLE_TASKS) {
    const expected = PUBLIC_EXAMPLES.filter((example) => example.task === name);
    const group = page.getByRole("region", { name, exact: true }).getByRole("link");
    const links = await group.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("href")),
    );
    expect(links, name).toHaveLength(expected.length);
    expect(new Set(links), name).toEqual(new Set(expected.map(({ id }) => `/examples/${id}`)));
    await expect(task(page, name)).toHaveText(`${name} ${String(expected.length)}`);
  }
  for (const hiddenId of INTERNAL_GALLERY_FIXTURES) {
    await expect(page.locator(`a[href="/examples/${hiddenId}"]`)).toHaveCount(0);
  }
});

test("gallery cards render frameless chart-only tiles with no duplicate HTML title footers", async ({
  page,
}) => {
  await page.goto("/examples");
  const details = await cards(page).evaluateAll((links) =>
    links.map((link) => {
      const strong = link.querySelector("strong");
      const caption = link.querySelector(".caption");
      return {
        href: link.getAttribute("href"),
        accessibleName: link.getAttribute("aria-label") ?? link.textContent?.trim() ?? "",
        hasStrong: strong !== null,
        hasVisibleCaption: caption !== null,
        captionText: caption?.textContent?.trim() ?? "",
      };
    }),
  );
  expect(details).toHaveLength(PUBLIC_EXAMPLES.length);
  for (const card of details) {
    expect(card.accessibleName.length, String(card.href)).toBeGreaterThan(0);
    expect(card.hasStrong, String(card.href)).toBe(false);
    if (card.href === "/examples/showcase/kyoto-sakura") {
      expect(card.hasVisibleCaption, card.href).toBe(true);
      expect(card.captionText, card.href).toBe("Kyoto cherry blossoms, 812–2026");
    } else {
      expect(card.hasVisibleCaption, String(card.href)).toBe(false);
    }
  }
});

for (const [width, height] of [
  [1024, 900],
  [1280, 900],
  [1440, 900],
] as const) {
  test(`wide and tall previews render at natural aspect ratio and >= 0.5x scale at ${String(width)} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/examples");
    for (const id of [
      "tile/heatmap",
      "interaction/legend-focus",
      "path/trajectory",
      "interaction/linked-views",
    ] as const) {
      const img = page.locator(`a[href="/examples/${id}"] img`);
      await img.scrollIntoViewIfNeeded();
      await img.evaluate((node: HTMLImageElement) => {
        node.loading = "eager";
        return node.decode();
      });
      const metrics = await img.evaluate((node: HTMLImageElement) => {
        const box = node.getBoundingClientRect();
        return {
          naturalWidth: node.naturalWidth,
          naturalHeight: node.naturalHeight,
          renderedWidth: box.width,
          renderedHeight: box.height,
        };
      });
      const naturalRatio = metrics.naturalWidth / metrics.naturalHeight;
      const renderedRatio = metrics.renderedWidth / metrics.renderedHeight;
      const scale = metrics.renderedWidth / metrics.naturalWidth;
      expect(Math.abs(renderedRatio - naturalRatio) / naturalRatio, id).toBeLessThan(0.02);
      expect(scale, `${id} scale at ${String(width)}px`).toBeGreaterThanOrEqual(0.5);
    }
  });
}

test("the first image of the gallery has priority, and the images below load later", async ({
  page,
}) => {
  const html = await (await page.request.get("/examples")).text();
  const images = html.match(/<img [^>]*previews[^>]*>/g) ?? [];
  expect(images).toHaveLength(PUBLIC_EXAMPLES.length);
  expect(images.filter((image) => image.includes('fetchpriority="high"'))).toEqual([images[0]]);
  expect(images.filter((image) => image.includes('loading="lazy"'))).toHaveLength(
    PUBLIC_EXAMPLES.length - 3,
  );
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const [width, height] of [
    [1440, 900],
    [375, 812],
  ] as const) {
    test(`each gallery card uses a quiet hairline border on the ${colorScheme} page at ${String(width)} px`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width, height });
      await page.goto("/examples");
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
      const found = await cards(page).evaluateAll((links) =>
        Promise.all(
          links.map(async (link) => {
            const image = link.querySelector("img")!;
            image.loading = "eager";
            await image.decode();
            const canvas = new OffscreenCanvas(1, 1);
            const context = canvas.getContext("2d")!;
            context.drawImage(image, 0, 0);
            const corner = context.getImageData(0, 0, 1, 1).data.slice(0, 3).join(", ");
            const frame = image.parentElement!;
            const [card, box] = [link.getBoundingClientRect(), image.getBoundingClientRect()];
            return {
              name: link.textContent.trim(),
              border: getComputedStyle(link).borderTopColor,
              borderWidth: getComputedStyle(link).borderTopWidth,
              // The card continues the paper of the chart.
              samePaper: getComputedStyle(frame).backgroundColor === `rgb(${corner})`,
              margin: Math.min(box.left - card.left, card.right - box.right, box.top - card.top),
              overflow: document.documentElement.scrollWidth - window.innerWidth,
            };
          }),
        ),
      );
      expect(found).toHaveLength(PUBLIC_EXAMPLES.length);
      for (const card of found) {
        expect(card.borderWidth, card.name).toBe("1px");
        expect(card.border, card.name).toBe(tokens.line);
        expect(card.border, card.name).not.toBe(tokens.controlLine);
        expect(card.samePaper, card.name).toBe(true);
        expect(card.margin, card.name).toBeGreaterThanOrEqual(8);
        expect(card.overflow, card.name).toBeLessThanOrEqual(0);
      }
    });
  }
}

test("the focus ring of a gallery card is not cut", async ({ page }) => {
  await page.goto("/examples");
  await cards(page).nth(1).focus();
  const { ring, space } = await cards(page)
    .nth(1)
    .evaluate((link) => {
      const style = getComputedStyle(link);
      const [card, item] = [
        link.getBoundingClientRect(),
        link.parentElement!.getBoundingClientRect(),
      ];
      return {
        ring: [style.outlineWidth, style.outlineOffset]
          .map((length) => Number(length.replace("px", "")))
          .reduce((sum, length) => sum + length),
        space: Math.min(card.left - item.left, card.top - item.top),
      };
    });
  expect(ring).toBeGreaterThan(0);
  expect(space).toBeGreaterThanOrEqual(ring);
});

test("the gallery filters by task, word, and tag, and the address holds the filter", async ({
  page,
}) => {
  await page.goto("/examples?vr=1");
  await waitForHydration(page);
  const status = page.getByRole("status");
  await expect(task(page, "All")).toHaveAttribute("aria-pressed", "true");

  await task(page, "Maps").click();
  await expect(page).toHaveURL(/\?vr=1&task=maps$/);
  await expect(task(page, "Maps")).toHaveAttribute("aria-pressed", "true");
  await expect(task(page, "Maps")).toBeFocused();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Maps"]);
  await expect(status).toHaveText(`${String(MAPS)} of ${String(PUBLIC_EXAMPLES.length)} examples`);

  const search = page.getByRole("searchbox", { name: "Search" });
  await search.fill("hol");
  await expect(page).toHaveURL(/q=hol&task=maps$/);
  await search.fill("holes ");
  await expect(page).toHaveURL(/q=holes&task=maps$/);
  await expect(cards(page)).toHaveText(["Polygons with holes"]);
  await expect(search).toHaveValue("holes ");

  // One search is one entry in the history.
  await page.goBack();
  await expect(search).toHaveValue("");
  await expect(cards(page)).toHaveCount(MAPS);
  await page.goBack();
  await expect(task(page, "All")).toHaveAttribute("aria-pressed", "true");
  await expect(cards(page)).toHaveCount(PUBLIC_EXAMPLES.length);
  await page.goForward();
  await page.goForward();
  await expect(cards(page)).toHaveCount(1);

  await page.getByLabel("Tag").selectOption("canvas");
  await expect(page.getByText("No example matches the filter.")).toBeVisible();
  await page.getByRole("button", { name: "Show all examples" }).click();
  await expect(cards(page)).toHaveCount(PUBLIC_EXAMPLES.length);
  await expect(page).toHaveURL(/\?vr=1$/);
});

test("a gallery address opens its filter, and an unknown task shows all examples", async ({
  page,
}) => {
  await page.goto("/examples?task=facets&q=free");
  await expect(cards(page)).toHaveText([/sized by category count/, /free y scales/]);
  await expect(page.getByRole("searchbox", { name: "Search" })).toHaveValue("free");

  await page.goto("/examples?vr=1&task=unknown&tag=nope&category=bar");
  await expect(page.getByRole("status")).toContainText(
    `${String(PUBLIC_EXAMPLES.length)} examples`,
  );
  await expect(page.getByRole("status")).toContainText("unknown task or tag");
  await expect(page).toHaveURL(/\?vr=1$/);
});

test("an example links to the gallery with the filter of its task", async ({ page }) => {
  await page.goto("/examples/hex/basic");
  await page.getByRole("main").getByRole("link", { name: "Maps", exact: true }).click();
  await expect(page).toHaveURL(/\/examples\?task=maps$/);
  await expect(cards(page)).toHaveCount(MAPS);
  await cards(page).first().click();
  await expect(page).toHaveURL(/\/examples\/path\/trajectory$/);
});

test("detail is specimen-first and orders Svelte, builder, then JSON without a React stub", async ({
  page,
}) => {
  await page.goto("/examples/line/multi-series");
  await expect(page.locator(".gg-example-frame")).toBeVisible();
  const tabs = page.getByRole("tablist", { name: "Code representations" }).getByRole("tab");
  await expect(tabs).toHaveText(["Svelte", "Builder (TS)", "Spec (JSON)"]);
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Svelte, builder, JSON" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in Playground" })).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "More examples" }).getByRole("listitem"),
  ).toHaveCount(3);
});

test("detail shows a React tab after Svelte only when Example.tsx exists", async ({ page }) => {
  await page.goto("/examples/smooth/loess-scatter");
  const tabs = page.getByRole("tablist", { name: "Code representations" }).getByRole("tab");
  await expect(tabs).toHaveText(["Svelte", "React", "Builder (TS)", "Spec (JSON)"]);
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Svelte, React, builder, JSON" })).toBeVisible();
});

test("gallery React tab exposes the authored inspection example", async ({ page }) => {
  await page.goto("/examples/interaction/tooltip");
  await waitForHydration(page);
  const code = page.locator(".code-section");
  const svelte = code.getByRole("tab", { name: "Svelte", exact: true });
  const react = code.getByRole("tab", { name: "React", exact: true });
  await expect(svelte).toHaveAttribute("aria-selected", "true");
  await expect(code.getByRole("tabpanel")).toContainText("<script lang=");
  await react.click();
  await expect(react).toHaveAttribute("aria-selected", "true");
  await expect(code.getByRole("tabpanel")).toContainText("function PenguinInspection");
  await expect(code.getByRole("tabpanel")).toContainText('contentMode="interactive"');
  await expect(code.getByRole("tabpanel")).toContainText("Remember this penguin");
});

for (const id of ["interaction/tooltip", "hex/basic"] as const) {
  test(`the chart of ${id} takes the place of its preview`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/examples/${id}`);
    await waitForHydration(page);
    const preview = page.getByAltText(EXAMPLES.find((example) => example.id === id)!.title);
    const code = page.getByRole("heading", { name: /JSON$/ });
    const top = async () => (await code.boundingBox())!.y + (await page.evaluate(() => scrollY));
    const box = (await preview.boundingBox())!;
    expect([box.width, box.height]).toEqual([640, 400]);
    const before = await top();
    const load = page.getByRole("button", { name: "Load interactive chart" });
    const button = (await load.boundingBox())!;
    expect(button.x + button.width).toBeLessThan(box.x + box.width);
    await load.click();
    await expect(page.locator('.gg-plot-root[data-gg-ready="true"]')).toBeVisible();
    await expect(preview).toHaveCount(0);
    expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(40);
  });
}

for (const [path, width, height] of [
  ["/examples/point/scatter-color", 640, 400],
  ["/examples/interaction/linked-views", 640, 1140],
  ["/examples/interaction/legend-focus", 960, 320],
] as const) {
  test(`VR detail isolates ${path} at canonical geometry`, async ({ page }) => {
    await page.goto(`${path}?vr&theme=light`);
    // Under ?vr, page prose chrome is hidden; the frame stays measurable.
    await expect(page.locator(".example-prose:visible")).toHaveCount(0);
    const frame = page.locator(".gg-example-frame");
    await expect(frame).toBeVisible();
    await expect(frame).toHaveCSS("width", `${String(width)}px`);
    await expect(frame).toHaveCSS("height", `${String(height)}px`);
  });
}
