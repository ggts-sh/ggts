/** Entries that the interaction search page filters. Each one links to a section of the interaction reference. */
export interface InteractionReferenceEntry {
  id: string;
  name: string;
  summary: string;
  href: string;
  keywords: readonly string[];
}

export const INTERACTION_REFERENCE_INDEX: readonly InteractionReferenceEntry[] = [
  {
    id: "static-default",
    name: "Static by default",
    summary: "No capture layer or gesture until a capability is enabled.",
    href: "/guide/interaction-reference#static-default",
    keywords: ["opt in", "capture", "scroll"],
  },
  {
    id: "inspect",
    name: "Inspect and pin",
    summary: "HTML tooltip, semantic crosshair, pointer and keyboard traversal.",
    href: "/guide/interaction-reference#inspect",
    keywords: ["tooltip", "crosshair", "pin", "keyboard"],
  },
  {
    id: "point-selection",
    name: "Point selection",
    summary: "Select records by stable semantic keys, not renderer indices.",
    href: "/guide/interaction-reference#point-selection",
    keywords: ["select", "multiple", "keys"],
  },
  {
    id: "interval-selection",
    name: "Interval selection",
    summary: "Brush a rectangle; receive domain, pixels, and semantic keys.",
    href: "/guide/interaction-reference#interval-selection",
    keywords: ["brush", "rectangle", "domain", "facet", "union", "cross-panel"],
  },
  {
    id: "zoom",
    name: "Brush zoom",
    summary: "Zoom x, y, or both with an explicit area tool and reset path.",
    href: "/guide/interaction-reference#zoom",
    keywords: ["domain", "reset", "double click"],
  },
  {
    id: "legend-focus",
    name: "Legend focus",
    summary: "Preview or commit discrete legend groups across SVG and canvas.",
    href: "/guide/interaction-reference#legendfocus",
    keywords: ["legendFocus", "onlegendfocus", "emphasis", "keyboard", "touch"],
  },
  {
    id: "legend-filter",
    name: "Legend filtering",
    summary: "Include or exclude groups before stats/scales; color identity stable.",
    href: "/guide/interaction-reference#legendfilter",
    keywords: [
      "legendFilter",
      "filter",
      "GuideLegend",
      "onlegendfilter",
      "checkbox",
      "stable color",
    ],
  },
  {
    id: "controlled-tool",
    name: "Controlled tool",
    summary: "Bind active Inspect / Select area / Zoom area to React or Svelte state.",
    href: "/guide/interaction-reference#controlled-tool",
    keywords: ["tool", "state", "mode"],
  },
  {
    id: "shared-controller",
    name: "Shared controller",
    summary: "Scoped selection, emphasis, and domains across plots and UI.",
    href: "/guide/interaction-reference#shared-controller",
    keywords: ["createPlotInteraction", "linked views", "scope", "reconcileKeys"],
  },
  {
    id: "identity",
    name: "Stable identity",
    summary: "Unique application datum keys for inspection and selection across updates.",
    href: "/guide/interaction-reference#identity",
    keywords: ["identity", "datum key", "lineage", "sourceKeys"],
  },
  {
    id: "events",
    name: "Typed events",
    summary: "Focused callbacks or PlotInteractionEvent with explicit phases.",
    href: "/guide/interaction-reference#events",
    keywords: ["oninspect", "onselect", "onzoom", "oninteraction", "phase"],
  },
  {
    id: "diagnostics",
    name: "Diagnostics",
    summary: "Structured codes, props, suggestions, and doc URLs.",
    href: "/guide/interaction-reference#diagnostics",
    keywords: ["ondiagnostic", "warning", "error", "suggestions"],
  },
  {
    id: "accessibility",
    name: "Accessibility",
    summary: "Keyboard traversal, Delete clear, live region, labelled DOM, controlled tools.",
    href: "/guide/interaction-reference#accessibility",
    keywords: ["screen reader", "keyboard", "live region", "focus", "delete", "escape"],
  },
];
