/**
 * The pages of the two sidebars, in reading order. The landing pages, the
 * previous and next links, and the breadcrumbs read the same lists.
 *
 * The browser loads this module, so it must not import the route table.
 */
export interface NavigationEntry {
  path: string;
  label: string;
}

export interface NavigationGroup {
  heading: string;
  entries: readonly NavigationEntry[];
}

export type NavigationOwner = "docs" | "reference";

export const NAVIGATION: Readonly<Record<NavigationOwner, readonly NavigationGroup[]>> = {
  docs: [
    {
      heading: "Start",
      entries: [
        { path: "/guide/getting-started", label: "Getting started" },
        { path: "/guide/coming-from-ggplot2", label: "Coming from ggplot2" },
      ],
    },
    {
      heading: "Core grammar",
      entries: [
        { path: "/guide/statistics-positions", label: "Statistics & positions" },
        { path: "/guide/scales-guides", label: "Scales & guides" },
        { path: "/guide/temporal-scales", label: "Dates" },
        { path: "/guide/facets-coordinates", label: "Facets & coordinates" },
      ],
    },
    {
      heading: "Interactions",
      entries: [{ path: "/guide/interactions", label: "Interactions" }],
    },
    {
      heading: "Production",
      entries: [{ path: "/guide/production", label: "Production" }],
    },
    {
      heading: "Agents",
      entries: [{ path: "/guide/agents", label: "Agent sandboxes" }],
    },
  ],
  reference: [
    { heading: "Geoms", entries: [{ path: "/reference/geoms", label: "Geoms" }] },
    { heading: "Stats", entries: [{ path: "/reference/stats", label: "Stats" }] },
    { heading: "Positions", entries: [{ path: "/reference/positions", label: "Positions" }] },
    { heading: "Scales", entries: [{ path: "/reference/scales", label: "Scales" }] },
    {
      heading: "Guides",
      entries: [
        { path: "/reference/guides", label: "Guides" },
        { path: "/reference/axes", label: "Axes" },
        { path: "/reference/labels", label: "Labels" },
        { path: "/reference/labs", label: "Labs" },
      ],
    },
    { heading: "Facets", entries: [{ path: "/reference/facets", label: "Facets" }] },
    { heading: "Coords", entries: [{ path: "/reference/coords", label: "Coords" }] },
    {
      heading: "Themes & palettes",
      entries: [
        { path: "/reference/themes", label: "Themes" },
        { path: "/reference/palettes", label: "Palettes" },
      ],
    },
    {
      heading: "Interactions",
      entries: [{ path: "/reference/interactions", label: "Interactions" }],
    },
    { heading: "CLI", entries: [{ path: "/reference/cli", label: "CLI" }] },
    { heading: "Diagnostics", entries: [{ path: "/guide/errors", label: "Diagnostics" }] },
    {
      heading: "Schema & editions",
      entries: [{ path: "/reference/schema", label: "Schema & editions" }],
    },
  ],
};

/** The search at /reference/interactions leads to this page, and no sidebar lists it. */
const INTERACTION_REFERENCE = "/guide/interaction-reference";

const pages = Object.fromEntries(
  Object.entries(NAVIGATION).map(([owner, groups]) => [
    owner,
    groups.flatMap((group) => group.entries),
  ]),
) as Record<NavigationOwner, NavigationEntry[]>;

function findIn(owner: NavigationOwner, path: string): number {
  return pages[owner].findIndex((entry) => entry.path === path);
}

/** The sidebar and the header link that a page belongs to. */
export function navigationOwner(path: string): NavigationOwner | undefined {
  if (
    path === "/reference" ||
    path.startsWith("/reference/") ||
    path === INTERACTION_REFERENCE ||
    findIn("reference", path) >= 0
  ) {
    return "reference";
  }
  return path === "/docs" || path.startsWith("/guide/") ? "docs" : undefined;
}

export function navigationLabel(path: string): string | undefined {
  return [...pages.docs, ...pages.reference].find((entry) => entry.path === path)?.label;
}

export function navigationHeading(path: string): string | undefined {
  return [...NAVIGATION.docs, ...NAVIGATION.reference].find((group) =>
    group.entries.some((entry) => entry.path === path),
  )?.heading;
}

/** The pages before and after a page in its sidebar. */
export function neighbors(path: string): { previous?: NavigationEntry; next?: NavigationEntry } {
  const owner = navigationOwner(path);
  if (owner === undefined) return {};
  const index = findIn(owner, path);
  if (index < 0) return {};
  const previous = pages[owner][index - 1];
  const next = pages[owner][index + 1];
  return {
    ...(previous !== undefined && { previous }),
    ...(next !== undefined && { next }),
  };
}

/** The first page of a group, if it has the name of the group: the heading is its link. */
export function headingPage(
  group: Pick<NavigationGroup, "entries"> & { heading?: string },
): NavigationEntry | undefined {
  const [entry] = group.entries;
  return entry?.label === group.heading ? entry : undefined;
}
