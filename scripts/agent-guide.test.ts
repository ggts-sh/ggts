/** The guide Agent sandboxes: who does each step, and what the CLI answers in the agent loop. */
import { describe, expect, it } from "bun:test";

import { GUIDE_CATALOG } from "../apps/docs/src/lib/catalog/guide.ts";
import { runCommand } from "../packages/cli/src/index.ts";
import { codeBlocks } from "./guide-code-contract.ts";
import { guideMarkdown } from "./guide-files.ts";
import { renderMarkdown } from "./guide-markdown.ts";

const markdown = guideMarkdown("agents");
const html = renderMarkdown(markdown);
const blocks = codeBlocks(markdown);
const json = blocks.filter((block) => block.language === "json").map((block) => block.source);

/** Run the CLI on a spec in a file, as the agent does. */
async function ggts(command: "check" | "render", spec: unknown) {
  let stdout = "";
  let stderr = "";
  const exitCode = await runCommand([command, "chart.json"], {
    readStdin: () => Promise.reject(new Error("The guide passes a file")),
    readFile: () => JSON.stringify(spec),
    writeOut: (text) => {
      stdout += text;
    },
    writeErr: (text) => {
      stderr += `${text}\n`;
    },
  });
  const diagnostics = stderr
    .split("\n")
    .filter((line) => line !== "")
    .map(
      (line) =>
        JSON.parse(line) as {
          kind: string;
          path: string;
          fix?: { example: unknown };
        },
    );
  return { exitCode, stdout, diagnostics };
}

describe("Agent sandboxes", () => {
  it("separates local app coding agents from sandboxed runtime agents", () => {
    const intro = html.slice(0, html.indexOf('<h2 id="human-setup"'));
    expect(intro).toContain("/guide/getting-started");
    expect(intro).toContain("/llms.txt");
    expect(intro).toContain("&lt;GGPlot&gt;");
    expect(intro).toContain("gg()");
    expect(intro).toContain("PortableSpec");
    expect(intro).toMatch(/sandboxed runtime agents/i);
  });

  it("omits metadiscourse openers, colon narration, stale pins, and instead", () => {
    expect(markdown).not.toContain("You do every step of this section");
    expect(markdown).not.toContain("The agent does every step of this section");
    expect(markdown).not.toContain("Install Wrangler:");
    expect(markdown).not.toContain("Start the Worker:");
    expect(markdown).not.toContain("@anthropic-ai/claude-code@2.1.358");
    expect(markdown).not.toContain("Bash(bunx ggts *)");
    expect(markdown).not.toContain("/sandbox/coding-agents/");
    expect(markdown).not.toMatch(/\binstead\b/i);
    expect(markdown).not.toMatch(/:\n\n```/m);
    expect(markdown).not.toContain("/guide/getting-started#check-a-spec");
  });

  it("starts with Cloudflare Containers and has a Docker tab with no local repo mode", () => {
    const [, options] = /role="radiogroup" aria-label="Sandbox">(.*?)<\/div>/.exec(html)!;
    expect([...options!.matchAll(/<span>([^<]+)<\/span>/g)].map((match) => match[1])).toEqual([
      "Cloudflare Containers",
      "Docker",
    ]);
    const catalogEntry = GUIDE_CATALOG.find(({ slug }) => slug === "agents")!;
    expect(catalogEntry.description).toContain("Cloudflare Containers");
    expect(catalogEntry.description).not.toContain("Cloudflare Sandbox");
    expect(html).toContain("https://developers.cloudflare.com/containers/");
    expect(html).toContain("bun add --dev wrangler");
    expect(html).toContain("npm install --save-dev wrangler");
    expect(html).toContain("pnpm add --save-dev wrangler");
  });

  it("shows a host GGPlot spec snippet with registerAll, validate(input, {}), and --inspect", () => {
    const hostSnippet = blocks.find((block) => block.language === "tsx")?.source ?? "";
    expect(hostSnippet).toContain("registerAll()");
    expect(hostSnippet).toContain("validate(input, {})");
    expect(hostSnippet).toContain("normalize(");
    expect(hostSnippet).toContain("<GGPlot spec=");
    expect(markdown).toContain("ggts render --inspect");
    expect(markdown).toContain("Warnings and hints");
  });

  it("has Human setup and Agent loop sections", () => {
    const headings = [...html.matchAll(/<h2 [^>]*>([^<]+)<\/h2>/g)].map(([, title]) => title);
    expect(headings.slice(0, 2)).toEqual(["Human setup", "Agent loop"]);
  });

  it("puts the prompt in a callout, and commands in shell blocks", () => {
    const [setup, loop] = html.split('<h2 id="agent-loop"');
    expect(setup).toContain('role="group" aria-label="Agent prompt"');
    expect(loop).not.toContain("Agent prompt");
    const shell = blocks.filter((block) => block.language === "sh").map((block) => block.source);
    expect(shell.length).toBeGreaterThan(5);
    for (const line of shell.join("\n").split("\n"))
      expect(line).toMatch(
        /^(?:mkdir|cp|bun|bunx|ggts|claude|curl|docker|export|\. |[A-Z_]+=| {2}\S)/,
      );
  });

  it("runs the container on Node 24 for ggts and links the schema, index, and diagnostics", () => {
    const dockerfile = blocks.find((block) => block.language === "dockerfile")?.source ?? "";
    expect(dockerfile).toContain("FROM node:24-slim");
    expect(dockerfile).not.toContain("FROM oven/bun");
    expect(dockerfile).toContain("npm install -g @anthropic-ai/claude-code @ggts-sh/cli@");
    const code = blocks.map((block) => block.source).join("\n");
    expect(code).not.toMatch(/\b(?:npx|pnpm|yarn)\b/);
    expect(code).not.toContain("bunx ggts");
    expect(code).toContain("ggts check chart.json");
    expect(code).toContain("ggts render chart.json > chart.svg");
    for (const href of ["/schema/v1.json", "/llms.txt", "/guide/errors"])
      expect(html).toContain(`href="${href}"`);
  });

  it("shows the error that the CLI gives, and the fix repairs the spec", async () => {
    const [source, shown] = json.map((text) => JSON.parse(text) as Record<string, unknown>);
    const spec = source as { aes: Record<string, unknown> };
    const first = await ggts("check", spec);
    expect(first.exitCode).toBe(3);
    expect(first.diagnostics).toEqual([shown as (typeof first.diagnostics)[number]]);

    const { path, fix } = first.diagnostics[0]!;
    expect(path).toBe("/aes/x");
    spec.aes["x"] = fix!.example;
    const second = await ggts("check", spec);
    expect(second.exitCode).toBe(0);
    expect(second.stdout).toBe("");
    expect(second.diagnostics.map(({ kind }) => kind)).not.toContain("error");

    const render = await ggts("render", spec);
    expect(render.exitCode).toBe(0);
    expect(render.stdout).toContain("Annual sales");
  });
});
