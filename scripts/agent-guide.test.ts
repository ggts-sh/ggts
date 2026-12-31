/** The guide Agent sandboxes: who does each step, and what the CLI answers in the agent loop. */
import { describe, expect, it } from "bun:test";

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
  it("has one section for the person and one for the agent, and each says who acts", () => {
    const sections = [...html.matchAll(/<h2 [^>]*>([^<]+)<\/h2>\s*<p>(.*?)<\/p>/g)].map(
      ([, title, first]) => [title, first],
    );
    expect(sections.map(([title]) => title).slice(0, 2)).toEqual(["Human setup", "Agent loop"]);
    expect(sections[0]![1]).toStartWith("You do every step of this section");
    expect(sections[1]![1]).toStartWith("The agent does every step of this section");
  });

  it("starts with Cloudflare Sandbox and has a tab for a local machine or Docker", () => {
    const [, options] = /role="radiogroup" aria-label="Sandbox">(.*?)<\/div>/.exec(html)!;
    expect([...options!.matchAll(/<span>([^<]+)<\/span>/g)].map((match) => match[1])).toEqual([
      "Cloudflare Sandbox",
      "Local or Docker",
    ]);
  });

  it("puts the prompt in a callout, and commands in shell blocks", () => {
    const [setup, loop] = html.split('<h2 id="agent-loop"');
    expect(setup).toContain('role="group" aria-label="Agent prompt"');
    expect(loop).not.toContain("Agent prompt");
    const shell = blocks.filter((block) => block.language === "sh").map((block) => block.source);
    expect(shell.length).toBeGreaterThan(5);
    for (const line of shell.join("\n").split("\n"))
      expect(line).toMatch(/^(?:mkdir|cp|bun|bunx|claude|curl|docker|export|\. |[A-Z_]+=| {2}\S)/);
  });

  it("uses Bun, and links the schema, the index, and the diagnostics", () => {
    const code = blocks.map((block) => block.source).join("\n");
    expect(code).not.toMatch(/\b(?:npm|npx|pnpm|yarn)\b/);
    expect(code).toContain("bunx ggts check chart.json");
    expect(code).toContain("bunx ggts render chart.json > chart.svg");
    for (const href of ["/schema/v1.json", "/llms.txt", "/guide/errors", "/guide/advisories"])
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
