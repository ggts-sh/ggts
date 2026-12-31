import { describe, expect, it } from "bun:test";

import { createDocsRouteInventory } from "./docs-route-inventory.ts";
import { GUIDE_PAGES } from "./guide-files.ts";

describe("progressive Docs journey", () => {
  it("lands the getting-started chapter as the grammar entry point", () => {
    expect(
      createDocsRouteInventory().find((route) => route.path === "/guide/getting-started"),
    ).toMatchObject({
      canonicalPath: "/guide/getting-started",
      shell: "docs",
      index: true,
      sitemap: true,
    });
    const page = GUIDE_PAGES.find((entry) => entry.slug === "getting-started");
    expect(page?.markdown).toContain("# Getting started");
    expect(page?.markdown).toContain("/reference/geoms");
  });

  it("publishes the consolidated interaction and production chapters", () => {
    const expected = [
      ["/guide/interactions", "/examples/interaction/linked-views"],
      ["/guide/production", "/reference/cli"],
    ] as const;
    const inventory = createDocsRouteInventory();
    const pages = GUIDE_PAGES;
    for (const [path, evidence] of expected) {
      expect(inventory.some((entry) => entry.path === path)).toBe(true);
      const page = pages.find((entry) => `/guide/${entry.slug}` === path);
      expect(page?.markdown).toContain(evidence);
    }
    const production = pages.find((entry) => entry.slug === "production");
    for (const needle of PRODUCTION_EVIDENCE) {
      expect(production?.markdown).toContain(needle);
    }
  });
});

const PRODUCTION_EVIDENCE = [
  "/guide/errors#quickstart-troubleshooting",
  "/examples/point/scatter-color",
  "/reference/cli",
  "support-matrix.json",
] as const;
