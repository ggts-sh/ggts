export type DocsRouteKind = "page" | "alias" | "endpoint" | "performance";
export type DocsShell = "site" | "docs";

export interface RouteHeading {
  id: string;
  title: string;
  level: number;
}

export interface DocsRouteMetadata {
  path: string;
  title: string;
  description: string;
  canonicalPath: string;
  kind: DocsRouteKind;
  index: boolean;
  sitemap: boolean;
  shell: DocsShell;
  headings?: RouteHeading[];
}

/** A group of links on a landing page. */
export interface PageIndexGroup {
  heading?: string;
  entries: readonly { path: string; label: string; description: string }[];
}
