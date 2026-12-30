/**
 * The Svelte package ships its chart font to every app that imports `<GGPlot>`.
 * Browsers fetch each face that a theme uses, so the files must be WOFF2.
 */
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = join(import.meta.dirname, "..");
const sceneView = join(root, "packages/svelte/src/lib/scene/SceneView.svelte");
const fontsDir = join(root, "packages/svelte/src/lib/fonts");

function fontFaceFiles(file: string): string[] {
  const source = readFileSync(file, "utf8");
  return [...source.matchAll(/src:\s*url\("([^"]+)"\)\s*format\("woff2"\)/g)].map((match) =>
    resolve(dirname(file), match[1]!),
  );
}

describe("Svelte package chart fonts", () => {
  it("declares the light, regular, and bold faces as WOFF2 files", () => {
    const files = fontFaceFiles(sceneView);
    expect(files.map((file) => file.slice(fontsDir.length + 1))).toEqual([
      "RobotoCondensed-Light.woff2",
      "RobotoCondensed-Regular.woff2",
      "RobotoCondensed-Bold.woff2",
    ]);
    for (const file of files) {
      expect(readFileSync(file).subarray(0, 4).toString("latin1")).toBe("wOF2");
    }
  });

  it("ships no font format other than WOFF2", () => {
    const fonts = readdirSync(fontsDir).filter((name) => !name.endsWith(".txt"));
    expect(fonts.filter((name) => !name.endsWith(".woff2"))).toEqual([]);
  });
});
