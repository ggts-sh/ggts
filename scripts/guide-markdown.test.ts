/**
 * The minimal markdown renderer backing every guide surface: heading
 * fragments, HTML escaping, link prefixing, code blocks, and prompt callouts.
 */
import { describe, expect, it } from "bun:test";

import { extractMarkdownHeadings, renderMarkdown } from "./guide-markdown.ts";

describe("renderMarkdown", () => {
  it("renders headings, paragraphs, lists, code, inline code, links", () => {
    const html = renderMarkdown(
      "# T\n\npara with `code` and [x](/y)\n\n- a\n- b\n\n```ts\nconst a = 1 < 2;\n```\n",
    );
    expect(html).toContain('<h1 id="t">T</h1>');
    expect(html).toContain('<p>para with <code>code</code> and <a href="/y">x</a></p>');
    expect(html).toContain("<ul><li>a</li><li>b</li></ul>");
    expect(html).toContain('<code class="hljs language-ts"');
    expect(html).toContain('hljs-keyword">const</span>');
    expect(html).toContain('hljs-number">1</span>');
    expect(html).toContain("&lt;");
  });

  it("keeps the old ids of a heading, and does not show them", () => {
    const md = "## `palette-exhausted` {#palette-exhausted-pipeline #old}";
    expect(renderMarkdown(md)).toBe(
      '<h2 id="palette-exhausted"><span id="palette-exhausted-pipeline"></span><span id="old"></span><code>palette-exhausted</code></h2>',
    );
    expect(extractMarkdownHeadings(md)).toEqual([
      { level: 2, id: "palette-exhausted", title: "palette-exhausted" },
    ]);
  });

  it("escapes HTML everywhere", () => {
    expect(renderMarkdown("<script>alert(1)</script>")).not.toContain("<script>");
  });

  it("prefixes root-relative guide links for project-hosted docs", () => {
    const html = renderMarkdown(
      "[docs](/guide/errors) [external](https://example.com)",
      "/ggsvelte",
    );
    expect(html).toContain('href="/ggsvelte/guide/errors"');
    expect(html).toContain('href="https://example.com"');
  });

  it("gives every code fence a copy control, a status, and keyboard access", () => {
    const html = renderMarkdown('```json fragment\n{"x": 1}\n```\n\n```sh\nbunx ggts\n```');
    expect(html.match(/<button type="button"[^>]*aria-label="Copy code"/g)).toHaveLength(2);
    expect(html.match(/role="status"/g)).toHaveLength(2);
    expect(html.match(/<pre tabindex="0"/g)).toHaveLength(2);
  });

  it("renders a prompt fence as a labelled callout, not as code", () => {
    const html = renderMarkdown("```prompt\nPlot <sales> by year.\n```");
    expect(html).toContain('role="group" aria-label="Agent prompt"');
    expect(html).toContain('aria-label="Copy prompt"');
    expect(html).toContain("Plot &lt;sales&gt; by year.");
    expect(html).not.toMatch(/<pre|<code/);
  });

  it("wraps tables in a scroll container and marks only comparison tables", () => {
    const compare = renderMarkdown("| R | ggts |\n| --- | --- |\n| `a \\| b` | [c](/c) |", "/docs");
    expect(compare).toContain('<div class="table-wrap"><table class="table-compare">');
    expect(compare).toContain(
      '<thead><tr><th scope="col">R</th><th scope="col">ggts</th></tr></thead>',
    );
    expect(compare).toContain("<td><code>a | b</code></td>");
    expect(compare).toContain('<td><a href="/docs/c">c</a></td>');

    const kv = renderMarkdown("| Exit code | Meaning |\n| --- | --- |\n| `0` | Success |");
    expect(kv).toContain('<div class="table-wrap"><table>');
    expect(kv).not.toContain("table-compare");
  });

  it("gives an install fence one command for each package manager, with bun first", () => {
    const html = renderMarkdown("```install complete\n--dev --exact @ggts-sh/cli\n```");
    expect(html).toContain('role="radiogroup" aria-label="Package manager"');
    expect(html.match(/<input type="radio"[^>]*>/g)).toHaveLength(3);
    expect(html.match(/ checked/g)).toHaveLength(1);
    expect(html).toMatch(/value="bun"[^>]* checked/);
    const text = html.replaceAll(/<[^>]+>/g, "\n");
    expect(text).toContain("bun add --dev --exact @ggts-sh/cli");
    expect(text).toContain("npm install --save-dev --save-exact @ggts-sh/cli");
    expect(text).toContain("pnpm add --save-dev --save-exact @ggts-sh/cli");
  });

  it("renders a switch with one option for each section, and keeps the heading anchors", () => {
    const html = renderMarkdown(
      ":::switch Target\n## React\n\none\n\n## Type `Script`\n\n### Part\n\ntwo\n:::\n\n## After",
    );
    expect(html).toContain('role="radiogroup" aria-label="Target"');
    expect(html).toMatch(/value="react" checked>.*React/);
    expect(html).toMatch(/value="type-script">.*Type Script/);
    expect(html.match(/<section class="switch-panel"/g)).toHaveLength(2);
    expect(html).toContain('<h2 id="type-script">');
    expect(html).toContain('<h3 id="part">Part</h3>');
    expect(html.indexOf('<h2 id="after">')).toBeGreaterThan(html.lastIndexOf("</section>"));
  });

  it("renders a synced code group with one copy control in the tab bar", () => {
    const html = renderMarkdown(":::code\n```r\nx\n```\n```tsx\ny\n```\n:::");
    expect(html).toContain('role="radiogroup" aria-label="Language"');
    expect(html).toContain('class="switch switch-code" data-copy-block');
    expect(html).toContain('<div class="switch-code-bar">');
    expect(html).toContain('<div class="switch-code-panels">');
    expect(html).toMatch(/value="r" data-sync="language" checked>.*R ggplot2/);
    expect(html).toMatch(/value="tsx" data-sync="language">.*React/);
    expect(html.match(/<button type="button"[^>]*aria-label="Copy code"/g)).toHaveLength(1);
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html.match(/<pre /g)).toHaveLength(2);
  });

  it("gives each group of radio inputs its own name", () => {
    const code = ":::code\n```r\nx\n```\n```ts\ny\n```\n:::";
    const names = [...renderMarkdown(`${code}\n\n${code}`).matchAll(/name="([^"]+)"/g)];
    expect(new Set(names.map((match) => match[1])).size).toBe(2);
  });

  it("draws a named chart", () => {
    expect(renderMarkdown(":::chart cars", "", (name) => `<svg>${name}</svg>`)).toBe(
      "<svg>cars</svg>",
    );
  });

  it("renders a chart shared across switch panels once with matching panel markers", () => {
    const md =
      ":::switch Target\n## A\n\n:::chart shared\n\n## B\n\n:::chart shared\n\n:::chart only-b\n\n## C\n\ntext\n:::";
    const html = renderMarkdown(md, "", (name) => `<svg>${name}</svg>`);
    expect(html.match(/<svg>shared<\/svg>/g)).toHaveLength(1);
    expect(html).toContain('<div class="switch-chart" data-in-1 data-in-2><svg>shared</svg></div>');
    expect(html).not.toContain("data-in-3");
    expect(html.match(/<svg>only-b<\/svg>/g)).toHaveLength(1);
    expect(html).not.toContain('<div class="switch-chart" data-in-2>');
  });

  it("rejects an unknown, an empty, and an unclosed directive", () => {
    expect(() => renderMarkdown(":::video x")).toThrow("Unknown directive");
    expect(() => renderMarkdown(":::switch Target\ntext\n## A\n:::")).toThrow("heading");
    expect(() => renderMarkdown(":::switch Target\n## A")).toThrow("Not closed");
    expect(() => renderMarkdown(":::code\ntext\n:::")).toThrow("code");
  });

  it("never stamps a classification label over a code block", () => {
    for (const fence of [
      '```json fragment\n{"x": 1}\n```',
      "```svelte complete\n<script></script>\n```",
      "```sh complete\nbun add @ggts-sh/svelte\n```",
      "```ts\nconst x = 1;\n```",
    ]) {
      const html = renderMarkdown(fence);
      expect(html).not.toContain("guide-code-classification");
      expect(html).not.toMatch(/>(Fragment|Complete file|Complete command|Complete example)</);
    }
  });

  it("adds stable unique heading fragments", () => {
    const html = renderMarkdown("# Events\n\n## `onselect` event\n\n## `onselect` event");
    expect(html).toContain('<h1 id="events">Events</h1>');
    expect(html).toContain('<h2 id="onselect-event"><code>onselect</code> event</h2>');
    expect(html).toContain('<h2 id="onselect-event-2"><code>onselect</code> event</h2>');
  });

  it("ignores hash comments inside backtick and tilde fenced code blocks", () => {
    const md = [
      "# Real title",
      "",
      "```sh fragment",
      "# not a heading",
      "cp -R a b",
      "```",
      "",
      "~~~\n## also not a heading\n~~~",
      "",
      "## Real section",
    ].join("\n");
    expect(extractMarkdownHeadings(md)).toEqual([
      { level: 1, id: "real-title", title: "Real title" },
      { level: 2, id: "real-section", title: "Real section" },
    ]);
  });
});
