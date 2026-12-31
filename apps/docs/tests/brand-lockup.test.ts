import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import SiteFooter from "$lib/components/SiteFooter.svelte";
import SiteHeader from "$lib/components/SiteHeader.svelte";

import { render } from "./helpers/render.js";

describe("site brand", () => {
  it.each([
    ["header", () => render(SiteHeader, { path: "/" })],
    ["footer", () => render(SiteFooter, {})],
  ])("links the mark and the lowercase name to the homepage in the %s", async (_, mount) => {
    mount();
    const brand = page.getByRole("link", { name: "ggts home" });
    await expect.element(brand).toHaveTextContent(/^\s*ggts\s*$/);
    await expect.element(brand).toHaveAttribute("href", "/");
    expect(brand.element().querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
});
