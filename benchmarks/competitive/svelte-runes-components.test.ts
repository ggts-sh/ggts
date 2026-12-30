/**
 * A component that Svelte compiles in legacy mode imports a flag that turns on
 * legacy mode for the whole app, and keeps the legacy runtime in the bundle.
 * A component without runes needs `<svelte:options runes />` to prevent that.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Glob } from "bun";
import { compile } from "svelte/compiler";

const library = join(import.meta.dir, "../../packages/svelte/src/lib");

describe("Svelte package components", () => {
  it("compile without the legacy mode of Svelte", () => {
    const files = [...new Glob("**/*.svelte").scanSync(library)];
    expect(files.length).toBeGreaterThan(200);
    const legacy = files.filter((file) => {
      const source = readFileSync(join(library, file), "utf8");
      const { js } = compile(source, { filename: file, generate: "client" });
      return js.code.includes("svelte/internal/flags/legacy");
    });
    expect(legacy).toEqual([]);
  });
});
