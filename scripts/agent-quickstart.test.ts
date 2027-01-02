import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { runCommand } from "../packages/cli/src/index.ts";
import {
  PROJECT_PROMPT,
  SANDBOX_SPEC,
  SANDBOX_SPEC_JSON,
  TYPESCRIPT_QUICKSTART_SOURCE,
} from "./agent-quickstart.ts";
import { codeBlocks } from "./guide-code-contract.ts";

test("the README sandbox chart runs through check and render without a framework", async () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const example = codeBlocks(readme).find((block) => block.language === "json");
  expect(example).toBeDefined();
  expect(JSON.parse(example!.source)).toEqual(SANDBOX_SPEC);
  for (const command of ["check", "render"] as const) {
    const output: string[] = [];
    const errors: string[] = [];
    expect(
      await runCommand([command], {
        readStdin: () => Promise.resolve(SANDBOX_SPEC_JSON),
        readFile: () => {
          throw new Error("unexpected file read");
        },
        writeOut: (text) => {
          output.push(text);
        },
        writeErr: (text) => {
          errors.push(text);
        },
      }),
    ).toBe(0);
    expect(
      errors.filter((line) => {
        const diagnostic: unknown = JSON.parse(line);
        return (
          typeof diagnostic === "object" &&
          diagnostic !== null &&
          "kind" in diagnostic &&
          diagnostic.kind === "error"
        );
      }),
    ).toEqual([]);
    if (command === "check") expect(output).toEqual([]);
    else expect(output.join("")).toContain("Annual sales");
  }
});

test("the complete TypeScript quickstart renders the penguin chart", () => {
  const result = Bun.spawnSync([process.execPath, "-e", TYPESCRIPT_QUICKSTART_SOURCE]);
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString()).toContain("<svg");
  expect(result.stdout.toString()).toContain("Flipper length (mm)");
});

test("PROJECT_PROMPT is 3-4 lines, tool-agnostic, and points agents to llms.txt and package.json", () => {
  const lines = PROJECT_PROMPT.trim().split("\n");
  expect(lines.length).toBeGreaterThanOrEqual(3);
  expect(lines.length).toBeLessThanOrEqual(4);
  expect(PROJECT_PROMPT).toContain("https://ggts.sh/llms.txt");
  expect(PROJECT_PROMPT).toContain("package.json");
  expect(PROJECT_PROMPT).toContain("@ggts-sh/react");
  expect(PROJECT_PROMPT).toContain("@ggts-sh/svelte");
  expect(PROJECT_PROMPT).toContain("@ggts-sh/core");
  expect(PROJECT_PROMPT).toContain("<GGPlot>");
  expect(PROJECT_PROMPT).toContain("gg()");
  expect(PROJECT_PROMPT).toContain("PortableSpec");
  expect(PROJECT_PROMPT).toContain("@ggts-sh/cli");
  for (const forbidden of [
    /\bbun\b/i,
    /\bbunx\b/i,
    /\bnpm\b/i,
    /\bpnpm\b/i,
    /\byarn\b/i,
    /node_modules/,
    /v1\.json/,
    /chart\.json/,
    /ggplot2['’]s/i,
    /ggts draws charts/i,
    /Ask me which data/i,
  ]) {
    expect(PROJECT_PROMPT).not.toMatch(forbidden);
  }
});
