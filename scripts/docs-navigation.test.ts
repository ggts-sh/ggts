import { describe, expect, it } from "bun:test";

import {
  NAVIGATION,
  navigationOwner,
  neighbors,
  type NavigationOwner,
} from "../apps/docs/src/lib/catalog/navigation.ts";

const labels = (owner: NavigationOwner) =>
  NAVIGATION[owner].map(({ heading, entries }) => [heading, entries.map((entry) => entry.label)]);

describe("docs navigation", () => {
  it("groups the guides by task", () => {
    expect(labels("docs")).toEqual([
      ["Start", ["Getting started", "Coming from ggplot2"]],
      [
        "Core grammar",
        ["Statistics & positions", "Scales & guides", "Dates", "Facets & coordinates"],
      ],
      ["Interactions", ["Interactions"]],
      ["Production", ["Production"]],
      ["Agents", ["Agent sandboxes"]],
    ]);
  });

  it("orders the reference by the grammar", () => {
    expect(labels("reference")).toEqual([
      [
        "Reference",
        [
          "Geoms",
          "Stats",
          "Positions",
          "Scales",
          "Guides",
          "Axes",
          "Labels",
          "Labs",
          "Coords",
          "Themes",
          "Palettes",
          "Interactions",
          "CLI",
          "Errors",
          "Advisories",
        ],
      ],
    ]);
  });

  it("assigns each page to one header link", () => {
    for (const path of ["/docs", "/guide/getting-started", "/guide/upgrading"]) {
      expect(navigationOwner(path), path).toBe("docs");
    }
    for (const path of [
      "/reference",
      "/reference/geoms/point",
      "/guide/errors",
      "/guide/interaction-reference",
    ]) {
      expect(navigationOwner(path), path).toBe("reference");
    }
    for (const path of ["/", "/themes", "/palettes", "/referenced"]) {
      expect(navigationOwner(path), path).toBeUndefined();
    }
  });

  it("follows the order of one sidebar and stops at its ends", () => {
    expect(neighbors("/guide/getting-started")).toEqual({
      next: { path: "/guide/coming-from-ggplot2", label: "Coming from ggplot2" },
    });
    expect(neighbors("/guide/temporal-scales")).toEqual({
      previous: { path: "/guide/scales-guides", label: "Scales & guides" },
      next: { path: "/guide/facets-coordinates", label: "Facets & coordinates" },
    });
    expect(neighbors("/guide/agents")).toEqual({
      previous: { path: "/guide/production", label: "Production" },
    });
    expect(neighbors("/reference/geoms").previous).toBeUndefined();
    for (const path of ["/docs", "/guide/upgrading", "/reference/geoms/point", "/themes"]) {
      expect(neighbors(path), path).toEqual({});
    }
  });
});
