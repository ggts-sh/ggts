export interface DocsTask {
  label: string;
  description: string;
  hrefs: readonly [string, ...string[]];
}

export const DOCS_TASKS = [
  {
    label: "Getting started",
    description: "Draw a first chart in React, Svelte, TypeScript, or an agent sandbox.",
    hrefs: ["/guide/getting-started"],
  },
  {
    label: "Scales, themes, color",
    description: "Axes, legends, chart themes, and categorical or sequential color.",
    hrefs: ["/guide/scales-guides"],
  },
  {
    label: "Interaction",
    description: "Inspect, pin, select, zoom, and linked semantic state.",
    hrefs: ["/guide/interactions"],
  },
  {
    label: "Layout and export",
    description: "Container sizing, SVG/canvas rendering, SSR, and headless SVG.",
    hrefs: ["/guide/production"],
  },
  {
    label: "Diagnostics",
    description: "Each error, warning, and hint, with its code.",
    hrefs: ["/guide/errors"],
  },
] as const satisfies readonly DocsTask[];
