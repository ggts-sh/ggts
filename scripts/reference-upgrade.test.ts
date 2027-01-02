/** Contracts for the #2410 Reference upgrade: stale copy, CLI install, CopyForAi, and empty cells. */
import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { requiredPages } from "./check-pages-links.ts";
import { buildDiagnosticsMd } from "./diagnostic-guides.ts";
import { buildReferenceSectionMarkdown, REFERENCE_SECTION_SLUGS } from "./gen-llms/reference-md.ts";

const ROOT = join(import.meta.dir, "..");
const REF_DIR = join(ROOT, "apps/docs/src/routes/reference");

function walkSvelteFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return walkSvelteFiles(full);
    return name.endsWith(".svelte") ? [full] : [];
  });
}

describe("reference upgrade contracts (#2410)", () => {
  it("contains zero v0.1, planned for R1, ggsvelte, or unidiomatic 'also if' strings", () => {
    const files = [
      ...walkSvelteFiles(REF_DIR),
      join(ROOT, "apps/docs/src/lib/catalog/facets.ts"),
      join(ROOT, "apps/docs/src/lib/catalog/interaction-index.ts"),
      join(ROOT, "scripts/docs-route-inventory-pages.ts"),
    ];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      const rel = file.slice(ROOT.length + 1);
      expect(content, rel).not.toMatch(/\bv0\.1\b/i);
      expect(content, rel).not.toMatch(/planned for R1/i);
      expect(content, rel).not.toMatch(/\bggsvelte\b/i);
      expect(content, rel).not.toMatch(/\balso if\b/i);
    }

    const diagnostics = buildDiagnosticsMd();
    expect(diagnostics).not.toMatch(/\balso if\b/i);
    expect(diagnostics.replaceAll(/\s+/g, " ")).toContain("even when their `severity` is `error`");
  });

  it("removes internal REPLACE migration notes and stale wording across Reference pages", () => {
    const coordsIndex = readFileSync(join(REF_DIR, "coords/+page.svelte"), "utf8");
    const coordsDetail = readFileSync(join(REF_DIR, "coords/[name]/+page.svelte"), "utf8");
    expect(coordsIndex).not.toMatch(/REPLACE family|mid-migration/i);
    expect(coordsDetail).not.toMatch(/\bREPLACE\b/);

    const axes = readFileSync(join(REF_DIR, "axes/+page.svelte"), "utf8");
    expect(axes).not.toMatch(
      /multi-channel bag|under pressure|\busually\b|\bseparately\b|\bloudly\b/i,
    );

    const guides = readFileSync(join(REF_DIR, "guides/+page.svelte"), "utf8");
    expect(guides).not.toMatch(
      /A guide shows the values of a scale|multi-channel bag|Authoring the guide itself is separate/i,
    );

    const labels = readFileSync(join(REF_DIR, "labels/+page.svelte"), "utf8");
    expect(labels).not.toMatch(/\bsilently\b|\bgreedily\b|\bindependently\b/i);

    const themes = readFileSync(join(REF_DIR, "themes/+page.svelte"), "utf8");
    expect(themes).not.toMatch(
      /ride <code>--gg-\*|paint elevated tooltip chrome|when authoring in Svelte/i,
    );

    const palettes = readFileSync(join(REF_DIR, "palettes/+page.svelte"), "utf8");
    expect(palettes).not.toMatch(/outruns the finite palette/i);

    const schema = readFileSync(join(REF_DIR, "schema/+page.svelte"), "utf8").replaceAll(
      /\s+/g,
      " ",
    );
    expect(schema).toContain("@ggts-sh/spec/schema/v1.json");
    expect(schema).toContain("validate()");
    expect(schema).toMatch(/constrained decoding/i);
    expect(schema).not.toMatch(/selects the look|keeps its look|gives the warning/i);
  });

  it("uses local Bun-first multi-manager install tabs on CLI Reference (ADR-0023)", () => {
    const cli = readFileSync(join(REF_DIR, "cli/+page.svelte"), "utf8");
    expect(cli).not.toContain("npm install -g");
    expect(cli).toContain("installCommands");
    expect(cli).toContain("@ggts-sh/cli @ggts-sh/skill");

    const cliMd = buildReferenceSectionMarkdown("cli", "https://ggts.sh")!;
    expect(cliMd).not.toContain("npm install -g");
    expect(cliMd).toContain("bun add --dev --exact @ggts-sh/cli @ggts-sh/skill");
    expect(cliMd).toContain("npm install --save-dev --save-exact @ggts-sh/cli @ggts-sh/skill");
    expect(cliMd).toContain("pnpm add --save-dev --save-exact @ggts-sh/cli @ggts-sh/skill");
  });

  it("wires CopyForAi and alternate Markdown link through the Reference layout", () => {
    const layoutPath = join(REF_DIR, "+layout.svelte");
    expect(existsSync(layoutPath)).toBe(true);
    const layout = readFileSync(layoutPath, "utf8");
    expect(layout).toContain("CopyForAi");
    expect(layout).toContain('rel="alternate"');
    expect(layout).toContain('type="text/markdown"');
    expect(layout).toContain(".md");
  });

  it("renders em-dash placeholders for empty Default/optional cells in Reference Markdown tables", () => {
    const facetsMd = buildReferenceSectionMarkdown("facets", "https://ggts.sh")!;
    expect(facetsMd).toContain("| — |");
    expect(facetsMd).not.toContain("|  |");

    for (const slug of REFERENCE_SECTION_SLUGS) {
      const md = buildReferenceSectionMarkdown(slug, "https://ggts.sh")!;
      const tableRows = md
        .split("\n")
        .filter((line) => line.startsWith("|") && !line.startsWith("| ---"));
      for (const row of tableRows) {
        expect(row, `${slug}: ${row}`).not.toMatch(/\|\s+\|/);
      }
    }
  });

  it("includes facets, schema, and errors HTML pages in check-pages-links requiredPages", () => {
    expect(requiredPages).toContain("reference/facets.html");
    expect(requiredPages).toContain("reference/schema.html");
    expect(requiredPages).toContain("guide/errors.html");
  });

  it("documents facets, interactions, and schema in the /reference meta description and syncs guides heading", () => {
    const pages = readFileSync(join(ROOT, "scripts/docs-route-inventory-pages.ts"), "utf8");
    const refBlock = pages.slice(
      pages.indexOf('path: "/reference",'),
      pages.indexOf('path: "/reference/geoms",'),
    );
    expect(refBlock).toMatch(/facet/i);
    expect(refBlock).toMatch(/interaction/i);
    expect(refBlock).toMatch(/schema/i);
    expect(pages).toContain("Legend focus, filter, and clear recovery");
  });
});
