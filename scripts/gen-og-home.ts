/**
 * Render the site-wide Open Graph / Twitter large-image card for ggts.sh.
 *
 * The card shows the mark, the headline, and the sandbox example. The size is
 * the standard 1200×630 social card.
 *
 *   bun scripts/gen-og-home.ts          # rewrite apps/docs/static/og/home-v9.png
 *   bun scripts/gen-og-home.ts --check  # assert committed PNG dimensions + IHDR
 *
 * Bump OG_HOME_FILENAME in docs-seo-image.ts (home-v9.png …) when iterating the
 * design so scrapers cannot serve a stale cached card after deploy.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium } from "@playwright/test";
import { registerAll, renderToSVGString } from "@ggts-sh/core";
import {
  BRAND_MARK_AXES,
  BRAND_MARK_POINTS,
  BRAND_MARK_SIZE,
} from "../apps/docs/src/lib/brand-mark";
import { SANDBOX_SPEC } from "./agent-quickstart";

import {
  OG_HOME_FILENAME,
  OG_HOME_HEIGHT,
  OG_HOME_PATH,
  OG_HOME_WIDTH,
  readPngSize,
} from "./docs-seo-image";
import { siteColor } from "./site-tokens";

const ROOT = resolve(import.meta.dir, "..");
const OUT_FILE = join(ROOT, "apps", "docs", "static", "og", OG_HOME_FILENAME);
const CHART_FONTS_DIR = join(ROOT, "packages", "svelte", "src", "lib", "fonts");
const SITE_FONTS_DIR = join(ROOT, "apps", "docs", "src", "lib", "fonts");

function fontFace(family: string, weight: string, file: string): string {
  const bytes = readFileSync(file);
  return `@font-face {
      font-family: "${family}";
      font-weight: ${weight};
      font-display: block;
      src: url("data:font/woff2;base64,${bytes.toString("base64")}") format("woff2");
    }`;
}

const FONT_FACES = [
  fontFace("Inter", "100 900", join(SITE_FONTS_DIR, "inter-latin-wght-normal.woff2")),
  fontFace("IBM Plex Mono", "400", join(SITE_FONTS_DIR, "ibm-plex-mono-latin-400-normal.woff2")),
  ...["Light:300", "Regular:400", "Bold:700"].map((face) => {
    const [name, weight] = face.split(":");
    return fontFace(
      "Roboto Condensed",
      weight!,
      join(CHART_FONTS_DIR, `RobotoCondensed-${name}.woff2`),
    );
  }),
].join("\n    ");

const INK = siteColor("light", "ink");
const ACCENT = siteColor("light", "accent");

const BRAND_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 ${String(BRAND_MARK_SIZE)} ${String(BRAND_MARK_SIZE)}" fill="${INK}" aria-hidden="true"><path d="${BRAND_MARK_AXES}"/>${BRAND_MARK_POINTS.map(
  ({ cx, cy, r }, i) =>
    `<circle cx="${String(cx)}" cy="${String(cy)}" r="${String(r)}"${i === BRAND_MARK_POINTS.length - 1 ? ` fill="${ACCENT}"` : ""}/>`,
).join("")}</svg>`;

function cardHtml(chartSvg: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    ${FONT_FACES}
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      width: ${String(OG_HOME_WIDTH)}px;
      height: ${String(OG_HOME_HEIGHT)}px;
      overflow: hidden;
      background: ${siteColor("light", "paper")};
      color: ${INK};
      font-family: "Inter", Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .card {
      display: grid;
      grid-template-columns: 500px minmax(0, 1fr);
      align-items: center;
      gap: 56px;
      height: 100%;
      padding: 56px 64px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 16px;
      margin: 0 0 44px;
      font-size: 44px;
      font-weight: 700;
      letter-spacing: -0.035em;
      line-height: 1;
    }
    h1 {
      margin: 0;
      font-size: 60px;
      font-weight: 650;
      letter-spacing: -0.035em;
      line-height: 1.08;
    }
    .meta {
      margin: 44px 0 0;
      color: ${siteColor("light", "muted")};
      font: 400 21px/1.6 "IBM Plex Mono", monospace;
    }
    .panel {
      padding: 22px 22px 14px;
      border: 1px solid ${siteColor("light", "line")};
      border-radius: 12px;
      background: ${siteColor("light", "card")};
      line-height: 0;
    }
    .panel svg {
      display: block;
      width: 100%;
      height: auto;
    }
  </style>
</head>
<body>
  <div class="card">
    <div>
      <p class="brand">${BRAND_MARK_SVG}<span>ggts</span></p>
      <h1>Grammar of graphics in TypeScript</h1>
      <p class="meta">React, Svelte, CLI<br>ggts.sh</p>
    </div>
    <div class="panel">${chartSvg}</div>
  </div>
</body>
</html>`;
}

export async function renderOgHome(outFile: string = OUT_FILE): Promise<void> {
  registerAll();
  const html = cardHtml(renderToSVGString(SANDBOX_SPEC, { width: 480, height: 380 }));
  const tmp = mkdtempSync(join(tmpdir(), "ggsvelte-og-"));
  const htmlPath = join(tmp, "card.html");
  writeFileSync(htmlPath, html);

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: OG_HOME_WIDTH, height: OG_HOME_HEIGHT },
      deviceScaleFactor: 1,
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    mkdirSync(dirname(outFile), { recursive: true });
    await page.screenshot({
      path: outFile,
      type: "png",
      animations: "disabled",
      caret: "hide",
      clip: { x: 0, y: 0, width: OG_HOME_WIDTH, height: OG_HOME_HEIGHT },
    });
  } finally {
    await browser.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

function checkCommitted(): void {
  if (!existsSync(OUT_FILE)) {
    throw new Error(`missing ${OUT_FILE}; run bun scripts/gen-og-home.ts`);
  }
  const size = readPngSize(readFileSync(OUT_FILE));
  if (size.width !== OG_HOME_WIDTH || size.height !== OG_HOME_HEIGHT) {
    throw new Error(
      `og home card is ${String(size.width)}×${String(size.height)}; expected ${String(OG_HOME_WIDTH)}×${String(OG_HOME_HEIGHT)}`,
    );
  }
  console.log(`ok ${OG_HOME_PATH} ${String(size.width)}×${String(size.height)}`);
}

if (import.meta.main) {
  if (process.argv.includes("--check")) {
    checkCommitted();
  } else {
    await renderOgHome();
    checkCommitted();
    console.log(`wrote ${OUT_FILE}`);
  }
}
