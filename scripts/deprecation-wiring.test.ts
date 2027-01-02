/**
 * Deprecation/release-notes wiring (ADR 0013): deprecations and
 * version-bumping changesets must link users to migration guidance.
 *
 * - Every `@deprecated` JSDoc in published package sources carries
 *   "since <version>" and an absolute upgrade-guide URL whose page and
 *   anchor really exist (anchors come from the same renderer the docs site
 *   uses — never a re-derived slug algorithm).
 * - Every pending changeset with a minor or major bump for a published
 *   package carries an explicit `Migration:` line — either a resolving
 *   guide URL or "none — additive" (optional trailing note allowed). An
 *   explicit marker, not prose keyword sniffing: additive minors must say so.
 * - A `Migration: none — additive…` claim requires a minor or major bump
 *   (not patch-only): new public surface is a feature under SemVer.
 */
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { GUIDE_PAGES } from "./guide-files.ts";
import { renderMarkdown } from "./guide-markdown.ts";

const ROOT = join(import.meta.dir, "..");
const GUIDE_URL_BASE = "https://ggts.sh/guide/";

/** slug → set of heading anchors rendered by the docs site. */
function guideAnchors(): Map<string, Set<string>> {
  const anchors = new Map<string, Set<string>>();
  for (const page of GUIDE_PAGES) {
    const ids = [...renderMarkdown(page.markdown).matchAll(/<h\d id="([^"]+)"/g)].map(
      (match) => match[1]!,
    );
    anchors.set(page.slug, new Set(ids));
  }
  return anchors;
}

function assertGuideUrlResolves(url: string, context: string): void {
  const anchors = guideAnchors();
  expect(url, `${context}: migration links must use ${GUIDE_URL_BASE}`).toStartWith(GUIDE_URL_BASE);
  const [slug = "", fragment] = url.slice(GUIDE_URL_BASE.length).split("#");
  expect([...anchors.keys()], `${context}: unknown guide page "${slug}"`).toContain(slug);
  if (fragment !== undefined) {
    expect(
      [...(anchors.get(slug) ?? [])],
      `${context}: anchor #${fragment} missing from guide/${slug}`,
    ).toContain(fragment);
  }
}

function* walkSources(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walkSources(path);
    else if (/\.(tsx?|svelte)$/.test(entry.name) && !entry.name.includes(".test.")) yield path;
  }
}

/** The full JSDoc block around each `@deprecated` occurrence in a file. */
function deprecatedBlocks(source: string): string[] {
  const blocks: string[] = [];
  for (const match of source.matchAll(/@deprecated/g)) {
    const start = source.lastIndexOf("/**", match.index);
    const end = source.indexOf("*/", match.index);
    blocks.push(start === -1 || end === -1 ? "" : source.slice(start, end + 2));
  }
  return blocks;
}

type Semver = readonly [number, number, number];

function parseSemver(version: string, context: string): Semver {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  expect(match, `${context}: expected X.Y.Z version, got "${version}"`).not.toBeNull();
  return [Number(match![1]), Number(match![2]), Number(match![3])];
}

function compareSemver(a: Semver, b: Semver): number {
  for (let i = 0; i < 3; i++) {
    if (a[i]! !== b[i]!) return a[i]! - b[i]!;
  }
  return 0;
}

/** Argument text of each `deprecatedPropDiagnostic(…)` call, skipping declarations and JSDoc links. */
function deprecatedPropCalls(source: string): string[] {
  const calls: string[] = [];
  for (const match of source.matchAll(/\bdeprecatedPropDiagnostic\s*\(/g)) {
    const before = source.slice(Math.max(0, match.index - 16), match.index);
    if (/\bfunction\s+$/.test(before) || /@link\s+$/.test(before)) continue;
    let depth = 1;
    let i = match.index + match[0].length;
    while (i < source.length && depth > 0) {
      if (source[i] === "(") depth++;
      else if (source[i] === ")") depth--;
      i++;
    }
    calls.push(source.slice(match.index, i));
  }
  return calls;
}

describe("deprecated surfaces link migration guidance", () => {
  const packages = ["spec", "core", "compose", "react", "svelte", "cli"];

  it("every @deprecated tag carries since-version and a resolving guide link", () => {
    for (const pkg of packages) {
      for (const file of walkSources(join(ROOT, "packages", pkg, "src"))) {
        for (const block of deprecatedBlocks(readFileSync(file, "utf8"))) {
          const context = `${file} deprecated block`;
          expect(block, `${context}: needs "since <version>"`).toMatch(/since \d+\.\d+\.\d+/i);
          const url = /https:\/\/\S+/.exec(block)?.[0];
          expect(url, `${context}: needs an absolute guide URL`).toBeDefined();
          assertGuideUrlResolves(url!, context);
        }
      }
    }
  });

  it("every deprecatedPropDiagnostic removeIn version is a future major version", () => {
    let callCount = 0;
    for (const pkg of packages) {
      const pkgJson = JSON.parse(
        readFileSync(join(ROOT, "packages", pkg, "package.json"), "utf8"),
      ) as { version: string };
      const current = parseSemver(pkgJson.version, `packages/${pkg}/package.json`);
      const minMajor = Math.max(2, current[0] + 1);
      for (const file of walkSources(join(ROOT, "packages", pkg, "src"))) {
        const source = readFileSync(file, "utf8");
        for (const call of deprecatedPropCalls(source)) {
          callCount++;
          const prop = /prop:\s*["']([^"']+)["']/.exec(call)?.[1] ?? "<unknown>";
          const removeInRaw = /removeIn:\s*["']([^"']+)["']/.exec(call)?.[1];
          const context = `${file} deprecatedPropDiagnostic(${prop})`;
          expect(removeInRaw, `${context}: needs a literal removeIn version`).toBeDefined();
          const removeIn = parseSemver(removeInRaw!, context);
          expect(
            compareSemver(removeIn, current),
            `${context}: removeIn ${removeInRaw} must be greater than ${pkgJson.version}`,
          ).toBeGreaterThan(0);
          expect(
            removeIn[0],
            `${context}: removeIn ${removeInRaw} must target major >= ${String(minMajor)}`,
          ).toBeGreaterThanOrEqual(minMajor);
        }
      }
    }
    expect(callCount).toBeGreaterThan(0);
  });
});

describe("version-bumping changesets carry an explicit migration marker", () => {
  const changesetDir = join(ROOT, ".changeset");
  const changesets = readdirSync(changesetDir).filter(
    (name) => name.endsWith(".md") && name !== "README.md",
  );

  it("every minor/major changeset states its migration story", () => {
    for (const name of changesets) {
      const body = readFileSync(join(changesetDir, name), "utf8");
      const frontmatter = /^---\n([\s\S]*?)\n---/.exec(body)?.[1] ?? "";
      const bumps = [...frontmatter.matchAll(/"@ggts-sh\/[^"]+":\s*(minor|major)/g)];
      if (bumps.length === 0) continue;
      const context = `.changeset/${name}`;
      const marker = /Migration: (\S[^\n]*)/.exec(body)?.[1];
      expect(
        marker,
        `${context}: minor/major changesets need "Migration: <guide URL>" or "Migration: none — additive"`,
      ).toBeDefined();
      // Exact form is preferred; a trailing note after "additive" is allowed.
      if (!marker!.startsWith("none — additive")) {
        // Changeset URLs use markdown autolink form (<https://…>) — MD034.
        assertGuideUrlResolves(marker!.trim().replaceAll(/^<|>$/g, ""), context);
      }
    }
  });

  it("claims of additive public surface use minor or major, not patch", () => {
    // SemVer: new themes, schemes, exports, props, and other opt-in public
    // names are features. "Migration: none — additive" is the marker for that
    // class of change (ADR 0013). Patch is for fixes, perf, and internal work.
    for (const name of changesets) {
      const body = readFileSync(join(changesetDir, name), "utf8");
      const frontmatter = /^---\n([\s\S]*?)\n---/.exec(body)?.[1] ?? "";
      const marker = /Migration: (\S[^\n]*)/.exec(body)?.[1];
      if (marker === undefined || !marker.startsWith("none — additive")) continue;
      const context = `.changeset/${name}`;
      const packageBumps = [...frontmatter.matchAll(/"@ggts-sh\/[^"]+":\s*(patch|minor|major)/g)];
      expect(packageBumps.length, `${context}: expected package bumps`).toBeGreaterThan(0);
      const levels = new Set(packageBumps.map((match) => match[1]));
      expect(
        levels.has("minor") || levels.has("major"),
        `${context}: "Migration: none — additive" requires minor (or major), not patch-only — new public surface is a feature`,
      ).toBe(true);
    }
  });
});
