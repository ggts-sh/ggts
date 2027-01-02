/** Whole-site 1.0 launch copy, positioning, feed parity, and hygiene gate (#2414). */
import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { EXAMPLES } from "../examples/manifest.ts";
import {
  buildGuideMarkdown,
  buildLlmsFull,
  buildLlmsIndex,
  docsDiscoveryFacts,
  type SkillFile,
} from "./gen-llms.ts";
import {
  buildReferenceDetailMarkdown,
  buildReferenceIndexMarkdown,
  buildReferenceSectionMarkdown,
  REFERENCE_SECTION_SLUGS,
  referenceDetailEntries,
} from "./gen-llms/reference-md.ts";
import { GUIDE_PAGES } from "./guide-files.ts";
import {
  CANONICAL_SENTENCE,
  GGSVELTE,
  POSSESSIVE_GGPLOT2,
  PRE_1_0,
  STALE_DOCS_ROUTES,
} from "./readme-copy-rules.ts";

const ROOT = join(import.meta.dir, "..");
const BUILD_DIR = join(ROOT, "apps/docs/build");
const CANONICAL_BASE = "https://ggts.sh";
const FACTS = docsDiscoveryFacts(CANONICAL_BASE);

const BANNED_POSITIONING: readonly RegExp[] = [
  POSSESSIVE_GGPLOT2,
  PRE_1_0,
  STALE_DOCS_ROUTES,
  /from ggplot2 to/i,
  /\bv0\.1\b/i,
  /planned for R1/i,
  /REPLACE-family/i,
  /\balso if\b/i,
  /will draw a PortableSpec/i,
  /Snow's pumps, named in place/i,
  /You do every step/i,
  /gives each group a color/i,
  /a ramp gives each number/i,
  /Some also have React code/i,
  /This page shows/i,
  /As you can see/i,
  /The table below/i,
  /The chart above/i,
  /online playground/i,
  /\/roadmap\b/i,
];

const BANNED_ADVERBS =
  /\b(very|really|just|simply|actually|extremely|incredibly|truly|quite|seamless|seamlessly|powerful|robust|delightful|effortless|effortlessly|unlock|empower|supercharge|on-the-fly|mechanically|explicitly|cleanly|properly|directly|literally|easily|gracefully|automatically|additionally|silently|loudly|greedily|declaratively|losslessly|solely|independently|currently|usually|mutually|non-blockingly|separately)\b/gi;

const HISTORICAL_GGSVELTE_RE =
  /upgrading#(?:ggsvelte-is-now-ggts|skill-moved-to-ggsvelte-skill|cli-moved-to-ggsvelte-cli)|ggsvelte is now ggts/;

function walk(dir: string, exts: readonly string[]): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (name === "node_modules" || name === "generated" || name === "fixtures") continue;
      out.push(...walk(full, exts));
    } else if (exts.some((ext) => full.endsWith(ext))) {
      out.push(full.slice(ROOT.length + 1));
    }
  }
  return out;
}

function stripCode(markdown: string): string {
  return markdown
    .replaceAll(/```[\s\S]*?```/g, (block) => "\n".repeat(block.split("\n").length - 1))
    .replaceAll(/`[^`\n]*`/g, "");
}

function stripHtmlComments(text: string): string {
  return text.replaceAll(/<!--[\s\S]*?-->/g, (comment) =>
    "\n".repeat(comment.split("\n").length - 1),
  );
}

function collapseWhitespace(text: string): string {
  return text.replaceAll(/\s+/g, " ");
}

function readRel(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

function packageReadmes(): string[] {
  return readdirSync(join(ROOT, "packages"))
    .map((pkg) => `packages/${pkg}/README.md`)
    .filter((p) => existsSync(join(ROOT, p)));
}

function uiTargets(): string[] {
  return [
    ...walk(join(ROOT, "apps/docs/src/routes"), [".svelte", ".ts"]),
    ...walk(join(ROOT, "apps/docs/src/lib/components"), [".svelte", ".ts"]),
    ...walk(join(ROOT, "apps/docs/src/lib/home"), [".svelte", ".ts"]),
    ...walk(join(ROOT, "apps/docs/src/lib/catalog"), [".ts"]),
    ...walk(join(ROOT, "examples"), ["meta.json"]),
  ];
}

function publicMarkdownTargets(): string[] {
  return [
    "README.md",
    "packages/skill/SKILL.md",
    ...walk(join(ROOT, "packages/skill/references"), [".md"]),
    ...packageReadmes(),
    ...walk(join(ROOT, "apps/docs/src/content/guide"), [".md"]).filter(
      (p) => !p.endsWith("/upgrading.md"),
    ),
  ];
}

function scanPositioning(label: string, text: string, allowHistoricalGgsvelte: boolean): string[] {
  const hits: string[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) continue;
    for (const pattern of BANNED_POSITIONING) {
      const match = pattern.exec(line);
      if (match !== null) hits.push(`${label}:${String(i + 1)} [${match[0]}]`);
    }
    if (GGSVELTE.test(line)) {
      const isStorageKey =
        (label.endsWith("docs-appearance.ts") || label.endsWith("AppearanceToggle.svelte")) &&
        trimmed.includes("DOCS_THEME_STORAGE_KEY");
      const isHistorical = allowHistoricalGgsvelte && HISTORICAL_GGSVELTE_RE.test(line);
      if (!isStorageKey && !isHistorical) hits.push(`${label}:${String(i + 1)} [ggsvelte]`);
    }
  }
  return hits;
}

function skillFiles(): SkillFile[] {
  const dir = join(ROOT, "packages/skill");
  return ["SKILL.md", ...readdirSync(join(dir, "references")).map((n) => `references/${n}`)].map(
    (path) => ({ path, markdown: readFileSync(join(dir, path), "utf8") }),
  );
}

describe("launch copy and hygiene gate (source and generated feeds)", () => {
  it("removes DESIGN.md in favor of split chart and site design contracts", () => {
    expect(existsSync(join(ROOT, "DESIGN.md"))).toBe(false);
    expect(existsSync(join(ROOT, "docs/chart-design.md"))).toBe(true);
    expect(existsSync(join(ROOT, "docs/site-design.md"))).toBe(true);
  });

  it("keeps the canonical positioning sentence on root README, SKILL.md, and generated llms.txt", () => {
    for (const path of ["README.md", "packages/skill/SKILL.md"]) {
      expect(collapseWhitespace(readRel(path)), path).toContain(CANONICAL_SENTENCE);
    }
    const llms = buildLlmsIndex(GUIDE_PAGES, EXAMPLES, FACTS);
    expect(collapseWhitespace(llms)).toContain(CANONICAL_SENTENCE);
    expect(llms).not.toMatch(/https:\/\/github\.com\/ggts-sh\/ggts\/blob\//);
    expect(llms).not.toMatch(/\]\(\//);
    expect(llms).not.toMatch(/\/roadmap\b/);
  });

  it("has zero stale positioning or leaked internal tokens across public sources and design contracts", () => {
    // docs/site-design.md quotes banned phrases inside rule descriptions, so scan docs/chart-design.md only here.
    const targets = ["docs/chart-design.md", ...publicMarkdownTargets(), ...uiTargets()];
    const hits = targets.flatMap((path) => {
      const raw = path.endsWith(".svelte") ? stripHtmlComments(readRel(path)) : readRel(path);
      return scanPositioning(path, raw, path.endsWith("/changelog.md"));
    });
    expect(hits).toEqual([]);
  });

  it("has zero stale positioning or leaked internal tokens across generated agent and Reference feeds", () => {
    const feeds: { label: string; text: string; historical: boolean }[] = [
      { label: "llms.txt", text: buildLlmsIndex(GUIDE_PAGES, EXAMPLES, FACTS), historical: false },
      { label: "llms-full.txt", text: buildLlmsFull(skillFiles(), [], FACTS), historical: false },
      {
        label: "reference.md",
        text: buildReferenceIndexMarkdown(CANONICAL_BASE),
        historical: false,
      },
      ...GUIDE_PAGES.filter((p) => p.slug !== "upgrading").map((page) => ({
        label: `guide/${page.slug}.md`,
        text: buildGuideMarkdown(page, FACTS),
        historical: page.slug === "changelog",
      })),
      ...REFERENCE_SECTION_SLUGS.map((slug) => ({
        label: `reference/${slug}.md`,
        text: buildReferenceSectionMarkdown(slug, CANONICAL_BASE) ?? "",
        historical: false,
      })),
      ...referenceDetailEntries().map((entry) => ({
        label: `reference/${entry.section}/${entry.name}.md`,
        text: buildReferenceDetailMarkdown(entry.section, entry.name, CANONICAL_BASE) ?? "",
        historical: false,
      })),
    ];
    expect(feeds.every((f) => f.text.length > 0)).toBe(true);
    const hits = feeds.flatMap((f) => scanPositioning(f.label, f.text, f.historical));
    expect(hits).toEqual([]);
  });

  it("has zero banned adverbs or intensifiers in public prose outside code", () => {
    const mdTargets = ["docs/chart-design.md", "docs/site-design.md", ...publicMarkdownTargets()];
    const hits: string[] = [];
    for (const path of mdTargets) {
      const lines = stripCode(readRel(path)).split("\n");
      for (let i = 0; i < lines.length; i++) {
        for (const match of lines[i]!.matchAll(BANNED_ADVERBS)) {
          hits.push(`${path}:${String(i + 1)} [${match[0]}]`);
        }
      }
    }
    for (const path of uiTargets()) {
      const raw = path.endsWith(".svelte") ? stripHtmlComments(readRel(path)) : readRel(path);
      const lines = raw.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!;
        const trimmed = line.trim();
        if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) {
          continue;
        }
        for (const match of line.matchAll(BANNED_ADVERBS)) {
          hits.push(`${path}:${String(i + 1)} [${match[0]}]`);
        }
      }
    }
    expect(hits).toEqual([]);
  });
});

// ci-unit.yml does not run build:docs; when built locally, verify the emitted artifacts too.
describe.skipIf(!existsSync(BUILD_DIR))("launch copy gate (built static site)", () => {
  it("keeps the canonical sentence on homepage and footer and clean footer/feed text", () => {
    const homeHtml = readRel("apps/docs/build/index.html");
    expect(collapseWhitespace(homeHtml)).toContain(CANONICAL_SENTENCE);
    const footer = homeHtml.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? "";
    expect(collapseWhitespace(footer)).toContain(CANONICAL_SENTENCE);
    expect(scanPositioning("index.html#footer", footer, false)).toEqual([]);

    const feedTargets = [
      "apps/docs/build/llms.txt",
      "apps/docs/build/llms-full.txt",
      "apps/docs/build/reference.md",
      ...walk(join(BUILD_DIR, "skill"), [".md"]),
      ...walk(join(BUILD_DIR, "guide"), [".md"]).filter((p) => !p.endsWith("/upgrading.md")),
      ...walk(join(BUILD_DIR, "reference"), [".md"]),
    ];
    expect(feedTargets.length).toBeGreaterThan(20);
    const hits = feedTargets.flatMap((path) =>
      scanPositioning(path, readRel(path), path.endsWith("/guide/changelog.md")),
    );
    expect(hits).toEqual([]);
  });
});
