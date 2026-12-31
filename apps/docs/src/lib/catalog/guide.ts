export interface GuideCatalogEntry {
  slug: string;
  title: string;
  description: string;
}

/** The guide pages: their addresses, titles, and descriptions. `navigation.ts` orders them. */
export const GUIDE_CATALOG = [
  {
    slug: "agents",
    title: "Agent sandboxes",
    description:
      "Run an agent in a Cloudflare Sandbox or in Docker that writes, checks, and renders a chart.",
  },
  {
    slug: "getting-started",
    title: "Getting started",
    description: "Draw a first chart in React, Svelte, TypeScript, or an agent sandbox.",
  },
  {
    slug: "coming-from-ggplot2",
    title: "Coming from ggplot2",
    description: "The ggts form of ggplot2 aesthetics, geoms, stats, scales, facets, and themes.",
  },
  {
    slug: "statistics-positions",
    title: "Statistics and positions",
    description:
      "Compute summaries and control how derived marks occupy the same coordinate space.",
  },
  {
    slug: "scales-guides",
    title: "Scales and guides",
    description: "Translate data domains into position, color, labels, axes, and legends.",
  },
  {
    slug: "facets-coordinates",
    title: "Facets and coordinates",
    description: "Repeat one grammar across panels and choose how axes compose the view.",
  },
  {
    slug: "temporal-scales",
    title: "Dates without preprocessing",
    description: "Value-driven date inference, strict parsers, overrides, and diagnostics.",
  },
  {
    slug: "interactions",
    title: "Interactions",
    description: "Inspection, selection, zoom, keyboard behavior, identity, and event contracts.",
  },
  {
    slug: "production",
    title: "Production",
    description:
      "Responsive sizing, SVG/canvas rendering, SSR and export, and tested runtime support.",
  },
  {
    slug: "interaction-reference",
    title: "Interaction reference",
    description: "Search interaction props, callbacks, event phases, and diagnostic codes.",
  },
  {
    slug: "errors",
    title: "Errors reference",
    description:
      "Understand validation, render, interaction, and CLI diagnostics and recover safely.",
  },
  {
    slug: "advisories",
    title: "Advisories",
    description: "Spec-lint advisories and the pipeline's disclosed heuristics.",
  },
  {
    slug: "upgrading",
    title: "Upgrade guide",
    description: "Check versions, apply fixture-backed changes, and verify each 0.x transition.",
  },
] as const satisfies readonly GuideCatalogEntry[];

export type GuideSlug = (typeof GUIDE_CATALOG)[number]["slug"];
