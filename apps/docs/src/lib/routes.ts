import { DOCS_ROUTES } from "./generated/routes.js";
import { NAVIGATION, type NavigationOwner } from "./catalog/navigation.js";
import type { DocsRouteMetadata, PageIndexGroup } from "./route-types.js";

export { DOCS_ROUTES };

const ROUTES: readonly DocsRouteMetadata[] = DOCS_ROUTES;
const ROUTES_BY_PATH = new Map<string, DocsRouteMetadata>(
  ROUTES.map((route) => [route.path, route]),
);

export function routePath(pathname: string, base: string): string {
  const hasBaseBoundary = base !== "" && (pathname === base || pathname.startsWith(`${base}/`));
  const withoutBase = hasBaseBoundary ? pathname.slice(base.length) : pathname;
  const path = withoutBase === "" ? "/" : withoutBase;
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

export function findDocsRoute(path: string): DocsRouteMetadata | undefined {
  return ROUTES_BY_PATH.get(path);
}

export function canonicalUrl(route: DocsRouteMetadata, canonicalBase: string): string {
  return `${canonicalBase.replace(/\/$/, "")}${route.canonicalPath}`;
}

export function sitemapRoutes(): DocsRouteMetadata[] {
  return ROUTES.filter((route) => route.sitemap);
}

/** The groups of a sidebar, with the description of each page for the landing page. */
export function pageIndex(owner: NavigationOwner): PageIndexGroup[] {
  return NAVIGATION[owner].map(({ heading, entries }) => ({
    heading,
    entries: entries.map(({ path, label }) => {
      const route = findDocsRoute(path);
      if (route === undefined) throw new Error(`The sidebar lists ${path}, which has no route`);
      return { path, label, description: route.description };
    }),
  }));
}
