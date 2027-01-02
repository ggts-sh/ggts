/** The feeds for agents: `/llms.txt`, `/llms-full.txt`, and the Markdown copy of each guide. */
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { NAVIGATION } from "../../apps/docs/src/lib/catalog/navigation.ts";
import { EXAMPLES } from "../../examples/manifest.ts";
import { ERROR_CATALOG } from "../../packages/spec/src/error-catalog.ts";
import {
  buildGuideMarkdown,
  buildLlmsFull,
  buildLlmsIndex,
  markdownOutsideFences,
  type SkillFile,
} from "../gen-llms.ts";
import { GUIDE_PAGES } from "../guide-files.ts";

const FACTS = {
  canonicalBase: "https://preview.example",
  packageVersion: "0.4.0",
  currentEdition: 2,
  themeNames: ["light", "dark"],
};

const SKILL_DIR = join(import.meta.dir, "..", "..", "packages", "skill");
const SKILL: readonly SkillFile[] = [
  "SKILL.md",
  ...readdirSync(join(SKILL_DIR, "references")).map((name) => `references/${name}`),
].map((path) => ({ path, markdown: readFileSync(join(SKILL_DIR, path), "utf8") }));

describe("llms surfaces", () => {
  it("llms.txt states the release and links to absolute addresses", () => {
    const txt = buildLlmsIndex(GUIDE_PAGES, EXAMPLES, FACTS);
    expect(txt).toContain("Package version: 0.4.0");
    expect(txt).toContain("Defaults edition: 2");
    expect(txt).toContain("Registered chart themes (2): light, dark");
    expect(txt).not.toMatch(/\]\(\//);
  });

  it("llms.txt opens with the canonical definition, workflow guardrail, and no ggplot2 possessive", () => {
    const txt = buildLlmsIndex(GUIDE_PAGES, EXAMPLES, FACTS);
    expect(
      txt.startsWith(
        "# ggts\n\n> ggts is a fast agent-native implementation of the grammar of graphics in TypeScript, inspired by ggplot2.\n",
      ),
    ).toBe(true);
    expect(txt).not.toContain("ggplot2's");
    expect(txt).not.toContain("ggplot2’s");
    expect(txt).toContain("@ggts-sh/react");
    expect(txt).toContain("@ggts-sh/svelte");
    expect(txt).toContain("PortableSpec");
    expect(txt).toContain("layers[]");
    expect(txt).toContain('{ "field": "displ" }');
    expect(txt).toContain("registerAll()");
    expect(txt).toContain("ggts check");
    expect(txt).toContain("ggts render");
  });

  it("llms.txt lists the schema, raw skill Markdown, every guide, every NAVIGATION.reference .md page, and every example", () => {
    const txt = buildLlmsIndex(GUIDE_PAGES, EXAMPLES);
    expect(txt.startsWith("# ggts\n")).toBe(true);
    expect(txt).toContain("(https://ggts.sh/schema/v1.json)");
    expect(txt).toContain("(https://ggts.sh/llms-full.txt)");
    expect(txt).toContain("(https://ggts.sh/skill/SKILL.md)");
    expect(txt).not.toMatch(/https:\/\/github\.com\/ggts-sh\/ggts\/blob\//);
    for (const page of GUIDE_PAGES) {
      if (page.slug === "upgrading") {
        expect(txt).not.toContain("(https://ggts.sh/guide/upgrading.md)");
      } else {
        expect(txt).toContain(`(https://ggts.sh/guide/${page.slug}.md)`);
      }
    }
    expect(txt).toContain("(https://ggts.sh/reference.md)");
    for (const group of NAVIGATION.reference) {
      for (const entry of group.entries) {
        expect(txt, entry.path).toContain(`(https://ggts.sh${entry.path}.md)`);
      }
    }
    for (const ex of EXAMPLES) expect(txt).toContain(`(https://ggts.sh/examples/${ex.id})`);
  });

  it("gives guide Markdown raw same-origin skill links and scopes the schema preamble to spec guides", () => {
    const specSlugs = new Set(["agents", "errors"]);
    for (const page of GUIDE_PAGES) {
      const markdown = buildGuideMarkdown(page, FACTS);
      const title = page.markdown.split("\n")[0]!.replace(/ \{#.*\}$/, "");
      expect(markdown.split("\n")[0]).toBe(title);
      expect(markdown, page.slug).toContain("(https://preview.example/llms.txt)");
      expect(markdown, page.slug).toContain("(https://preview.example/skill/");
      expect(markdown, page.slug).not.toMatch(
        /https:\/\/github\.com\/ggts-sh\/ggts\/blob\/main\/packages\/skill\//,
      );
      const preamble = markdown.split("\n")[2] ?? "";
      expect(preamble, page.slug).not.toMatch(/https:\/\/github\.com\/ggts-sh\/ggts\/blob\//);
      if (specSlugs.has(page.slug)) {
        expect(preamble, page.slug).toContain("(https://preview.example/schema/v1.json)");
        expect(preamble, page.slug).toContain("(https://preview.example/reference/cli.md)");
      } else {
        expect(preamble, page.slug).not.toContain("/schema/v1.json");
      }
      expect(markdownOutsideFences(markdown), page.slug).not.toMatch(/\]\(\//);
      // `complete`, `fragment`, and `prompt` are notes for this repository.
      expect(markdown, page.slug).not.toMatch(/^```(?:\w+ |prompt)/m);
    }
    const temporal = GUIDE_PAGES.find((page) => page.slug === "temporal-scales")!;
    expect(buildGuideMarkdown(temporal, FACTS)).toContain(
      "(https://preview.example/skill/references/scales-and-palettes.md)",
    );
  });

  it("keeps first-party interaction examples focused on the current API", () => {
    const inspection = EXAMPLES.find((example) => example.id === "interaction/tooltip");
    const selection = EXAMPLES.find((example) => example.id === "interaction/brush-zoom");
    const linked = EXAMPLES.find((example) => example.id === "interaction/linked-views");
    expect(inspection?.title).toBe("Inspect and pin data");
    expect(inspection?.tags).toContain("inspect");
    // #1010: every shipped example carries a written gallery description. The
    // rule this replaces was "deleted, not rewritten" — which was right about
    // AI slop and wrong as a permanent state.
    expect(inspection?.description.length).toBeGreaterThan(0);
    expect(selection?.title).toBe("Interval selection and zoom");
    expect(selection?.tags).toContain("select");
    expect(linked?.title).toBe("Link plots, controls, and a table");
    expect(linked?.tags).toContain("controller");
    expect(linked?.tags).toContain("linked-views");
  });

  it("llms-full.txt has the skill, the schema, and every diagnostic, and no guide", () => {
    const txt = buildLlmsFull(SKILL, [], FACTS);
    expect(txt).toContain("Package version: 0.4.0");
    expect(txt).toContain("(https://preview.example/schema/v1.json)");
    for (const { path, markdown } of SKILL) {
      expect(txt, path).toContain(/^# .+$/m.exec(markdown)![0]);
    }
    for (const code of Object.keys(ERROR_CATALOG)) expect(txt).toContain(`\`${code}\``);
    expect(txt).not.toContain("# Getting started");
  });

  it("llms-full.txt resolves links between skill files to raw same-origin /skill/ URLs", () => {
    const txt = markdownOutsideFences(buildLlmsFull(SKILL, [], FACTS));
    const targets = [...txt.matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1]!);
    expect(targets.filter((target) => !/^(?:https:\/\/|#)/.test(target))).toEqual([]);
    expect(targets.filter((target) => target.includes("github.com/ggts-sh/ggts/blob/"))).toEqual(
      [],
    );
    expect(targets).toContain("https://preview.example/skill/references/themes.md");
  });

  it("llms-full.txt has the spec and the component source of each example", () => {
    const examples = EXAMPLES.slice(0, 2).map((e) => ({
      ...e,
      specJSON: `{\n  "marker": "spec-${e.id}"\n}`,
      svelteSource: `<!-- svelte-${e.id} -->`,
      reactSource: `// react-${e.id}`,
      prunedRows: 10,
    }));
    const txt = buildLlmsFull([], examples);
    const exampleText = txt.slice(txt.indexOf("# Examples\n"));
    const specs = [...exampleText.matchAll(/```json\n([\s\S]*?)\n```/g)].map((match): unknown =>
      JSON.parse(match[1]!),
    );
    expect(specs).toEqual(examples.map((ex) => ({ marker: `spec-${ex.id}` })));
    for (const ex of examples) {
      expect(txt).toContain(`## ${ex.title} (${ex.id})`);
      expect(txt).toContain(`svelte-${ex.id}`);
      expect(txt).toContain(`react-${ex.id}`);
      expect(txt).toContain("Data sample: 10 rows omitted.");
    }
  });
});
