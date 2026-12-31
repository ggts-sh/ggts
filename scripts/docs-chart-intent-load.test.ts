/**
 * Guards: multi-specimen docs pages must not auto-import the chart stack on
 * mount. Intent (hover/focus/click) upgrades static shells. The browser test
 * `tests/visual/docs-home.spec.ts` checks the homepage, and `docs-themes.spec.ts`
 * and `docs-palettes.spec.ts` check the Themes and Palettes pages.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const docsSrc = path.join(root, "apps/docs/src");

function read(rel: string): string {
  return readFileSync(path.join(docsSrc, rel), "utf8");
}

describe("docs chart intent-gated load", () => {
  it("loads example live charts only after user intent", () => {
    const frame = read("lib/components/ExampleLiveFrame.svelte");
    expect(frame).toContain("observeUserIntent");
    expect(frame).not.toContain("observeNearViewport");
  });
});
