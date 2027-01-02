/** The Changelog, and the archive of the notes for 0.x at `/guide/upgrading`. */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { codeBlocks } from "./guide-code-contract.ts";
import { guideMarkdown } from "./guide-files.ts";
import { extractMarkdownHeadings, renderMarkdown } from "./guide-markdown.ts";

const PACKAGES = ["cli", "compose", "core", "react", "skill", "spec", "svelte"];
/** This package depends on each package that the diffs import. */
const REACT_PACKAGE = join(import.meta.dir, "..", "packages", "react");
const changelog = guideMarkdown("changelog");
const archive = guideMarkdown("upgrading");

/** The last version number in each level-2 heading that has one. */
function versions(markdown: string): string[] {
  return extractMarkdownHeadings(markdown)
    .filter(({ level }) => level === 2)
    .flatMap(({ title }) => title.match(/\d+\.\d+(?:\.\d+)?/g)?.slice(-1) ?? []);
}

function newestFirst(list: readonly string[]): string[] {
  return list.toSorted((left, right) => right.localeCompare(left, "en", { numeric: true }));
}

describe("Changelog", () => {
  it("has the newest version first, from 1.0.0", () => {
    expect(versions(changelog)[0]).toBe("1.0.0");
    expect(versions(changelog)).toEqual(newestFirst(versions(changelog)));
  });

  it("shows the old and the new line of an edit", () => {
    const diffs = codeBlocks(changelog).filter(({ language }) => language === "diff");
    expect(diffs.length).toBeGreaterThan(1);
    for (const { source } of diffs) expect(source).toMatch(/^\+ /m);
  });

  it("imports names that the packages export", async () => {
    const imports = [
      ...changelog.matchAll(/^\+ import (?:\{ (.+) \}|\w+) from "@ggts-sh\/(.+)";$/gm),
    ];
    expect(imports.length).toBeGreaterThan(5);
    for (const [, names = "default", path] of imports) {
      const file = Bun.resolveSync(`@ggts-sh/${path!}`, REACT_PACKAGE);
      const module = (await import(file)) as Record<string, unknown>;
      for (const name of names.split(", ")) expect(Object.keys(module), path).toContain(name);
    }
  });

  it("links each note of the archive", () => {
    const notes = extractMarkdownHeadings(archive).filter(({ level }) => level === 3);
    const linked = new Set(
      [...changelog.matchAll(/\]\(\/guide\/upgrading#([^)]+)\)/g)].map((match) => match[1]!),
    );
    expect(notes.map(({ id }) => id).filter((id) => !linked.has(id))).toEqual([]);
  });

  it("does not duplicate 0.65 or 0.64 under All notes for 0.x", () => {
    const allNotes = changelog.slice(changelog.indexOf("## All notes for 0.x"));
    expect(allNotes).not.toMatch(/^- \*\*0\.65:/m);
    expect(allNotes).not.toMatch(/^- \*\*0\.64:/m);
    expect(allNotes).toMatch(/^- \*\*0\.61:/m);
  });

  it("shows the headless register import for 0.64.0", () => {
    expect(changelog).toContain('from "@ggts-sh/core/headless/register"');
  });
});

describe("archive of the notes for 0.x", () => {
  it("has the newest version first", () => {
    expect(versions(archive)).toEqual(newestFirst(versions(archive)));
  });

  it("has each anchor that a published changelog links", () => {
    const ids = new Set(
      [...renderMarkdown(archive).matchAll(/ id="([^"]+)"/g)].map((match) => match[1]!),
    );
    const links = PACKAGES.flatMap((name) => {
      const file = join(import.meta.dir, "..", "packages", name, "CHANGELOG.md");
      return [...readFileSync(file, "utf8").matchAll(/guide\/upgrading#([a-z0-9-]+)/g)].map(
        (match) => match[1]!,
      );
    });
    expect(links.length).toBeGreaterThan(20);
    expect([...new Set([...links, "five-minute-path"])].filter((id) => !ids.has(id))).toEqual([]);
  });
});
