import { describe, expect, it } from "vitest";

import SiteFooter from "$lib/components/SiteFooter.svelte";
import SiteHeader from "$lib/components/SiteHeader.svelte";

import { render } from "./helpers/render.js";

function expectBrandLockup(container: HTMLElement, expectedSize: string): void {
  const link = container.querySelector<HTMLAnchorElement>("a.site-brand");
  expect(link?.getAttribute("aria-label")).toBe("ggts home");
  expect(link?.textContent?.trim()).toBe("ggts");

  const mark = link?.querySelector<SVGSVGElement>("svg");
  expect(mark?.getAttribute("aria-hidden")).toBe("true");
  expect(mark?.getAttribute("fill")).toBe("currentColor");
  expect(mark?.getAttribute("width")).toBe(expectedSize);
  expect(mark?.getAttribute("height")).toBe(expectedSize);
  expect(mark?.querySelectorAll("path")).toHaveLength(2);
}

describe("site brand lockup", () => {
  it("renders the decorative mark paired with a lowercase ggts link in header and footer", () => {
    const header = render(SiteHeader, { path: "/" });
    expectBrandLockup(header.container, "28");

    const footer = render(SiteFooter, {});
    expectBrandLockup(footer.container, "24");
  });
});
