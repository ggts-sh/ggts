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
      "Run a sandboxed agent in Cloudflare Containers or Docker that writes, checks, and renders a PortableSpec chart.",
  },
  {
    slug: "getting-started",
    title: "Getting started",
    description: "Draw a first chart in React, Svelte, TypeScript, or an agent sandbox.",
  },
  {
    slug: "coming-from-ggplot2",
    title: "Coming from ggplot2",
    description: "Map ggplot2 aesthetics, geoms, stats, scales, facets, and themes to ggts.",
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
    title: "Diagnostics",
    description: "Each error, warning, and hint of ggts, by code.",
  },
  {
    slug: "changelog",
    title: "Changelog",
    description: "The edits that each version needs, newest first.",
  },
  {
    slug: "upgrading",
    title: "Upgrade notes for 0.x",
    description: "The edits from each 0.x version to the next, newest first.",
  },
] as const satisfies readonly GuideCatalogEntry[];

export type GuideSlug = (typeof GUIDE_CATALOG)[number]["slug"];
