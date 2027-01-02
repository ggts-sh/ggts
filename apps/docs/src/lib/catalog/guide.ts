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
    description: "Summaries, binning, fits, maps, and position adjustments on mark layers.",
  },
  {
    slug: "scales-guides",
    title: "Scales and guides",
    description: "Map data domains to position, color, size, shape, axes, and legends.",
  },
  {
    slug: "facets-coordinates",
    title: "Facets and coordinates",
    description:
      "Split rows into panels and set flipped, transformed, fixed-aspect, or polar coordinates.",
  },
  {
    slug: "temporal-scales",
    title: "Dates",
    description:
      "Parse date strings, set explicit parsers and intervals, and format calendar ticks.",
  },
  {
    slug: "interactions",
    title: "Interactions",
    description: "Inspect, select, zoom, filter legends, and share interaction state across plots.",
  },
  {
    slug: "production",
    title: "Production",
    description:
      "Responsive sizing, SVG and canvas rendering, lean bundles, SSR, export, and runtime support.",
  },
  {
    slug: "interaction-reference",
    title: "Interaction reference",
    description: "Interaction props, callbacks, event phases, and diagnostic codes.",
  },
  {
    slug: "errors",
    title: "Diagnostics",
    description: "Each error, warning, and hint of ggts, by code.",
  },
  {
    slug: "changelog",
    title: "Changelog",
    description: "Breaking changes and required migration edits, newest first.",
  },
  {
    slug: "upgrading",
    title: "Upgrade notes for 0.x",
    description: "The edits from each 0.x version to the next, newest first.",
  },
] as const satisfies readonly GuideCatalogEntry[];

export type GuideSlug = (typeof GUIDE_CATALOG)[number]["slug"];
