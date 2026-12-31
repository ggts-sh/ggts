/**
 * The browser must not load the route table (about 120 KB). The server sends
 * the route of the current page, and `catalog/navigation.ts` has the sidebars.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const docsSrc = join(import.meta.dir, "..", "apps", "docs", "src");
const ROUTE_TABLE = /from\s*["'](?:\$lib|\.{1,2}(?:\/\.\.)*)\/(?:generated\/)?routes(?:\.js)?["']/;

describe("docs route table", () => {
  it("is not in a component or in the navigation module", () => {
    const files = [...new Bun.Glob("**/*.svelte").scanSync(docsSrc), "lib/catalog/navigation.ts"];
    expect(files.length).toBeGreaterThan(20);
    const offenders = files.filter((file) =>
      ROUTE_TABLE.test(readFileSync(join(docsSrc, file), "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
