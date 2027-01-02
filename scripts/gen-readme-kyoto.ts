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

function readModeTokens(mode: Mode): Map<string, string> {
  const tokensCss = readFileSync(join(ROOT, "apps/docs/src/styles/tokens.css"), "utf8");
  const pageSvelte = readFileSync(join(ROOT, "apps/docs/src/routes/+page.svelte"), "utf8");

  const rootLight = /:root\s*\{([^}]*)\}/.exec(tokensCss)?.[1] ?? "";
  const rootDark = /:root\[data-theme="dark"\]\s*\{([^}]*)\}/.exec(tokensCss)?.[1] ?? "";
  const editorial = /\.editorial-chart\s*\{([^}]*)\}/.exec(pageSvelte)?.[1] ?? "";
  const kyotoLight = /\.kyoto\s*\{([^}]*)\}/.exec(pageSvelte)?.[1] ?? "";
  const kyotoDark =
    /:global\(:root\[data-theme="dark"\]\)\s*\.kyoto\s*\{([^}]*)\}/.exec(pageSvelte)?.[1] ?? "";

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
  const resolved = svg.replaceAll(
    /var\(\s*(--[\w-]+)(?:\s*,\s*([^)]+))?\)/g,
    (_m, name, fallback) => {
      const value = tokens.get(name as string);
      if (value !== undefined) return resolveValue(value, tokens);
      if (fallback !== undefined) return resolveValue(fallback as string, tokens);
      throw new Error(`Unresolved CSS custom property in SVG: ${String(name)}`);
    },
  );
  if (resolved.includes("var(--")) {
    throw new Error("SVG still contains unresolved var(-- references");
  }
  return resolved;
}

function main(): void {
  registerAll();
  const raw = renderToSVGString(kyotoChart({ narrow: false }), {
    idPrefix: "readme-kyoto",
    width: WIDTH,
    height: HEIGHT,
  });
  mkdirSync(OUT_DIR, { recursive: true });
  for (const mode of ["light", "dark"] as const) {
    const tokens = readModeTokens(mode);
    const out = resolveSvgTokens(raw, tokens);
    const outPath = join(OUT_DIR, `kyoto-sakura-${mode}.svg`);
    writeFileSync(outPath, `${out}\n`);
  }
  console.log(`Generated Kyoto SVGs in ${OUT_DIR}`);
}

if (import.meta.main) main();
