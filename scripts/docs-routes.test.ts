import { describe, expect, it } from "bun:test";

import { findDocsRoute, pageIndex, routePath, sitemapRoutes } from "../apps/docs/src/lib/routes.ts";

describe("runtime docs route projection helpers", () => {
  it("strips only an exact deployment base boundary and normalizes trailing slashes", () => {
    expect(routePath("/ggsvelte", "/ggsvelte")).toBe("/");
    expect(routePath("/ggsvelte/guide/getting-started/", "/ggsvelte")).toBe(
      "/guide/getting-started",
    );
    expect(routePath("/ggsvelte-other/guide/getting-started", "/ggsvelte")).toBe(
      "/ggsvelte-other/guide/getting-started",
    );
  });

  it("keeps aliases out of the sitemap", () => {
    expect(sitemapRoutes().some((route) => route.kind === "alias")).toBe(false);
    expect(findDocsRoute("/examples/interactions/inspection")?.index).toBe(false);
  });

  it("gives each page of a sidebar a route and a description", () => {
    for (const owner of ["docs", "reference"] as const) {
      for (const { entries } of pageIndex(owner)) {
        for (const entry of entries) expect(entry.description.length).toBeGreaterThan(20);
      }
    }
  });
});
