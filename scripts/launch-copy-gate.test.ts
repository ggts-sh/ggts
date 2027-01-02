/** Whole-site 1.0 launch copy, positioning, feed parity, and hygiene gate (#2414). */
import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { CANONICAL_SENTENCE } from "./readme-copy-rules.ts";

const ROOT = join(import.meta.dir, "..");
const BUILD_DIR = join(ROOT, "apps/docs/build");

const BANNED_POSITIONING = [
  /ggplot2['’]s/i,
  /from ggplot2 to/i,
  /\bpre-1\.0\b/i,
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
] as const;

const BANNED_ADVERBS =
  /\b(very|really|just|simply|actually|extremely|incredibly|truly|quite|seamless|seamlessly|powerful|robust|delightful|effortless|effortlessly|unlock|empower|supercharge|on-the-fly|mechanically|explicitly|cleanly|properly|directly|literally|easily|gracefully|automatically|additionally|silently|loudly|greedily|declaratively|losslessly|solely|independently|currently|usually|mutually|non-blockingly|separately)\b/i;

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

describe("launch copy and hygiene gate", () => {
  it("removes DESIGN.md in favor of split chart and site design contracts", () => {
    expect(existsSync(join(ROOT, "DESIGN.md"))).toBe(false);
    expect(existsSync(join(ROOT, "docs/chart-design.md"))).toBe(true);
    expect(existsSync(join(ROOT, "docs/site-design.md"))).toBe(true);
  });

  it("keeps the canonical positioning sentence on root README, SKILL.md, homepage, footer, and llms.txt", () => {
    for (const path of ["README.md", "packages/skill/SKILL.md"]) {
      expect(collapseWhitespace(readRel(path)), path).toContain(CANONICAL_SENTENCE);
    }
    expect(existsSync(join(BUILD_DIR, "llms.txt"))).toBe(true);
    expect(collapseWhitespace(readRel("apps/docs/build/llms.txt"))).toContain(CANONICAL_SENTENCE);
    const homeHtml = readRel("apps/docs/build/index.html");
    expect(collapseWhitespace(homeHtml)).toContain(CANONICAL_SENTENCE);
    const footer = homeHtml.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? "";
    expect(collapseWhitespace(footer)).toContain(CANONICAL_SENTENCE);
  });

  it("keeps llms.txt raw same-origin without GitHub HTML blob URLs or /roadmap", () => {
    const llms = readRel("apps/docs/build/llms.txt");
    expect(llms).not.toMatch(/https:\/\/github\.com\/ggts-sh\/ggts\/blob\//);
    expect(llms).not.toMatch(/\]\(\//);
    expect(llms).not.toMatch(/\/roadmap\b/);
  });

  it("runs the Agent sandboxes Dockerfile on node:24-slim to match #!/usr/bin/env node", () => {
    const agents = readRel("apps/docs/src/content/guide/agents.md");
    const dockerfile = /```dockerfile[^\n]*\n([\s\S]*?)```/.exec(agents)?.[1] ?? "";
    expect(dockerfile).toContain("FROM node:24-slim");
    expect(dockerfile).not.toContain("FROM oven/bun");
    expect(dockerfile).toContain("npm install -g");
    expect(dockerfile).toContain("@ggts-sh/cli@");
    expect(readRel("packages/cli/bin/ggts.js").startsWith("#!/usr/bin/env node")).toBe(true);
  });

  it("has zero stale positioning or leaked internal tokens across source guides, skill, READMEs, UI, catalogs, and meta.json", () => {
    const sourceTargets = [...publicMarkdownTargets(), ...uiTargets()];

    const hits: string[] = [];
    for (const path of sourceTargets) {
      const lines = readRel(path).split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!;
        const trimmed = line.trim();
        if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) {
          continue;
        }
        for (const pattern of BANNED_POSITIONING) {
          const match = pattern.exec(line);
          if (match !== null) hits.push(`${path}:${String(i + 1)} [${match[0]}]`);
        }
        if (/ggsvelte/i.test(line)) {
          const allowedHistorical =
            path.endsWith("/changelog.md") &&
            /upgrading#(?:ggsvelte-is-now-ggts|skill-moved-to-ggsvelte-skill|cli-moved-to-ggsvelte-cli)|ggsvelte is now ggts/.test(
              line,
            );
          const allowedStorageKey =
            path === "apps/docs/src/lib/components/AppearanceToggle.svelte" ||
            trimmed.includes("DOCS_THEME_STORAGE_KEY");
          if (!allowedHistorical && !allowedStorageKey) {
            hits.push(`${path}:${String(i + 1)} [ggsvelte]`);
          }
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("has zero stale positioning or leaked internal tokens across built static feeds", () => {
    const feedTargets = [
      "apps/docs/build/llms.txt",
      "apps/docs/build/llms-full.txt",
      "apps/docs/build/reference.md",
      ...walk(join(BUILD_DIR, "skill"), [".md"]),
      ...walk(join(BUILD_DIR, "guide"), [".md"]).filter((p) => !p.endsWith("/upgrading.md")),
      ...walk(join(BUILD_DIR, "reference"), [".md"]),
    ];
    expect(feedTargets.length).toBeGreaterThan(20);

    const hits: string[] = [];
    for (const path of feedTargets) {
      const lines = readRel(path).split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!;
        for (const pattern of BANNED_POSITIONING) {
          const match = pattern.exec(line);
          if (match !== null) hits.push(`${path}:${String(i + 1)} [${match[0]}]`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("has zero banned adverbs or intensifiers in public prose outside code", () => {
    const mdTargets = ["docs/chart-design.md", "docs/site-design.md", ...publicMarkdownTargets()];
    const ui = uiTargets();

    const hits: string[] = [];
    for (const path of mdTargets) {
      const lines = stripCode(readRel(path)).split("\n");
      for (let i = 0; i < lines.length; i++) {
        const match = BANNED_ADVERBS.exec(lines[i]!);
        if (match !== null) hits.push(`${path}:${String(i + 1)} [${match[0]}]`);
      }
    }
    for (const path of ui) {
      const lines = readRel(path).split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!;
        const trimmed = line.trim();
        if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) {
          continue;
        }
        const match = BANNED_ADVERBS.exec(line);
        if (match !== null) hits.push(`${path}:${String(i + 1)} [${match[0]}]`);
      }
    }
    expect(hits).toEqual([]);
  });
});
