/**
 * Guards: multi-specimen docs pages must not auto-import the chart stack on
 * mount. Intent (hover/focus/click) upgrades static shells. The browser test
 * `tests/visual/docs-home.spec.ts` checks the homepage.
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
  it("loads ChartThemeLab and ThemeSpecimen only after user intent", () => {
    const lab = read("lib/components/ChartThemeLab.svelte");
    expect(lab).toContain("observeUserIntent");
    expect(lab).toContain("ensureLive");
    // Must not start the TemperaturesSpecimen import from onMount itself.
    expect(lab).toMatch(/onMount\(\(\) => \{\s*const el = host/);

    const specimen = read("lib/components/ThemeSpecimen.svelte");
    expect(specimen).toContain("observeUserIntent");
    expect(specimen).not.toContain("observeNearViewport");
    expect(specimen).not.toContain("eager");
  });

  it("loads the single shared palette preview eagerly; sequential plots stay intent-gated", () => {
    // One chart anchor per page: the 48-specimen gallery (whose intent gate
    // existed because dozens of chart imports locked SPA nav) is gone, so
    // PalettePreview deliberately imports its live chart from onMount.
    const preview = read("lib/components/PalettePreview.svelte");
    expect(preview).toContain('void import("./PaletteSpecimenLive.svelte")');
    expect(preview).not.toContain("observeUserIntent");

    // Index rows render without any chart-stack import.
    const index = read("lib/components/PaletteIndex.svelte");
    expect(index).not.toMatch(/import\s*\(/);
    expect(index).not.toContain("PaletteSpecimenLive");

    const sequential = read("lib/components/SequentialDeferredPlot.svelte");
    expect(sequential).toContain("observeUserIntent");
    expect(sequential).not.toContain("observeNearViewport");
  });

  it("loads example live charts only after user intent", () => {
    const frame = read("lib/components/ExampleLiveFrame.svelte");
    expect(frame).toContain("observeUserIntent");
    expect(frame).not.toContain("observeNearViewport");
  });
});
