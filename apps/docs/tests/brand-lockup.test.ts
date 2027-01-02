import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import SiteFooter from "$lib/components/SiteFooter.svelte";
import SiteHeader from "$lib/components/SiteHeader.svelte";

import { render } from "./helpers/render.js";

describe("site brand", () => {
  it.each([
    ["header", () => render(SiteHeader, { path: "/" }), 28],
    ["footer", () => render(SiteFooter, {}), 22],
  ])("links the mark and the lowercase name to the homepage in the %s", async (_, mount, size) => {
    mount();
    const brand = page.getByRole("link", { name: "ggts home" });
    await expect.element(brand).toHaveTextContent(/^\s*ggts\s*$/);
    await expect.element(brand).toHaveAttribute("href", "/");
    const svg = brand.element().querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("width")).toBe(String(size));
    expect(svg?.getAttribute("height")).toBe(String(size));
  });

  it("shows the canonical positioning statement in the footer", async () => {
    render(SiteFooter, {});
    await expect
      .element(
        page.getByText(
          "ggts is a fast agent-native implementation of the grammar of graphics in TypeScript, inspired by ggplot2.",
          { exact: true },
        ),
      )
      .toBeVisible();
  });
});
