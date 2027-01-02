/**
 * Generate theme-aware standalone Kyoto cherry-blossom SVGs for root README.md.
 *
 * GitHub sanitizes embedded SVG <img> tags and strips page CSS custom
 * properties, so this script resolves every `--site-*`, `--gg-*`, and
 * `--kyoto-*` token from the docs stylesheet and homepage source directly.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { kyotoChart } from "../apps/docs/src/lib/home/kyoto-chart.ts";

const ROOT = resolve(import.meta.dir, "..");
const OUT_DIR = join(ROOT, "docs", "assets");
const WIDTH = 1240;
const HEIGHT = 460;

type Mode = "light" | "dark";

function parseCustomProps(block: string): Map<string, string> {
  const props = new Map<string, string>();
  for (const match of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    props.set(match[1]!, match[2]!.trim());
  }
  return props;
}

function requireBlock(source: string, pattern: RegExp, label: string): string {
  const match = pattern.exec(source);
  if (match?.[1] === undefined) throw new Error(`Missing CSS block: ${label}`);
  return match[1];
}

function readModeTokens(mode: Mode): Map<string, string> {
  const tokensCss = readFileSync(join(ROOT, "apps/docs/src/styles/tokens.css"), "utf8");
  const pageSvelte = readFileSync(join(ROOT, "apps/docs/src/routes/+page.svelte"), "utf8");

  const rootLight = requireBlock(tokensCss, /:root\s*\{([^}]*)\}/, ":root");
  const rootDark = requireBlock(
    tokensCss,
    /:root\[data-theme="dark"\]\s*\{([^}]*)\}/,
    ':root[data-theme="dark"]',
  );
  const editorial = requireBlock(pageSvelte, /\.editorial-chart\s*\{([^}]*)\}/, ".editorial-chart");
  const kyotoLight = requireBlock(pageSvelte, /\.kyoto\s*\{([^}]*)\}/, ".kyoto");
  const kyotoDark = requireBlock(
    pageSvelte,
    /:global\(:root\[data-theme="dark"\]\)\s*\.kyoto\s*\{([^}]*)\}/,
    ':global(:root[data-theme="dark"]) .kyoto',
  );

  const tokens = new Map<string, string>();
  for (const src of [
    rootLight,
    ...(mode === "dark" ? [rootDark] : []),
    editorial,
    kyotoLight,
    ...(mode === "dark" ? [kyotoDark] : []),
  ]) {
    for (const [k, v] of parseCustomProps(src)) tokens.set(k, v);
  }
  return tokens;
}

function resolveValue(raw: string, tokens: Map<string, string>, seen = new Set<string>()): string {
  const trimmed = raw.trim();
  const varMatch = /^var\(\s*(--[\w-]+)(?:\s*,\s*([\s\S]+))?\)$/.exec(trimmed);
  if (varMatch === null) return trimmed;
  const name = varMatch[1]!;
  if (seen.has(name)) throw new Error(`Cyclic CSS custom property: ${name}`);
  seen.add(name);
  const next = tokens.get(name);
  if (next !== undefined) return resolveValue(next, tokens, seen);
  if (varMatch[2] !== undefined) return resolveValue(varMatch[2], tokens, seen);
  throw new Error(`Unresolved CSS custom property: ${name}`);
}

function resolveSvgTokens(svg: string, tokens: Map<string, string>): string {
  const resolved = svg.replaceAll(/var\(\s*(--[\w-]+)(?:\s*,\s*([^)]+))?\)/g, (expr) =>
    resolveValue(expr, tokens),
  );
  if (resolved.includes("var(--")) {
    throw new Error("SVG still contains unresolved var(-- references");
  }
  return resolved;
}

function main(): void {
  const check = process.argv.includes("--check");
  registerAll();
  const raw = renderToSVGString(kyotoChart({ narrow: false }), {
    idPrefix: "readme-kyoto",
    width: WIDTH,
    height: HEIGHT,
  });
  if (!check) mkdirSync(OUT_DIR, { recursive: true });
  for (const mode of ["light", "dark"] as const) {
    const out = `${resolveSvgTokens(raw, readModeTokens(mode))}\n`;
    const outPath = join(OUT_DIR, `kyoto-sakura-${mode}.svg`);
    if (check) {
      const current = readFileSync(outPath, "utf8");
      if (current !== out) {
        throw new Error(`Stale ${outPath}; run bun scripts/gen-readme-kyoto.ts`);
      }
    } else {
      writeFileSync(outPath, out);
    }
  }
  console.log(check ? "README Kyoto SVGs are current." : `Generated Kyoto SVGs in ${OUT_DIR}`);
}

if (import.meta.main) main();
