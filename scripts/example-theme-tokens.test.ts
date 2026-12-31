/**
 * The example frame gives `--fg`, `--bg`, `--surface`, and `--muted` to the
 * example chrome (`.gg-example-frame` in apps/docs/src/app.css). An example that
 * reads another name keeps its light fallback color in dark mode.
 */
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const FRAME_CSS = join(ROOT, "apps/docs/src/app.css");
const INTERACTION_EXAMPLES = join(ROOT, "examples/interaction");

function exampleSvelteSources(): Array<{ id: string; source: string }> {
  return readdirSync(INTERACTION_EXAMPLES, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const path = join(INTERACTION_EXAMPLES, entry.name, "Example.svelte");
      return { id: `interaction/${entry.name}`, source: readFileSync(path, "utf8") };
    });
}

describe("example frame tokens", () => {
  it("defines --fg in light and dark mode", () => {
    const css = readFileSync(FRAME_CSS, "utf8");
    expect(css).toMatch(/\n\.gg-example-frame\s*\{[^}]*--fg\s*:/s);
    expect(css).toMatch(/:root\[data-theme="dark"\] \.gg-example-frame\s*\{[^}]*--fg\s*:/s);
  });
});

describe("interaction example chrome", () => {
  for (const { id, source } of exampleSvelteSources()) {
    it(`${id} uses docs --fg (or inherit), never undefined --text`, () => {
      expect(source).not.toMatch(/var\(\s*--text\b/);
    });
  }

  it("linked-views body text and buttons track --fg so dark theme stays readable", () => {
    const source = readFileSync(
      join(INTERACTION_EXAMPLES, "linked-views", "Example.svelte"),
      "utf8",
    );
    // Buttons and table inherit the docs foreground token (or inherit body color).
    expect(source).toMatch(/color:\s*var\(\s*--fg\b/);
    expect(source).not.toMatch(/color:\s*var\(\s*--text\b/);
  });
});
