/**
 * Static chart shells fade out. Live plots snap in so marks do not fade.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "bun:test";

const ROOT = join(import.meta.dir, "..");
const FRAME = join(ROOT, "apps/docs/src/lib/components/ExampleLiveFrame.svelte");

function styleBlock(source: string): string {
  const match = source.match(/<style[^>]*>([\s\S]*?)<\/style>/);
  return match?.[1] ?? "";
}

describe("static-to-live shell fade", () => {
  const frame = readFileSync(FRAME, "utf8");

  it("fades the example preview, not the live host", () => {
    const css = styleBlock(frame);
    expect(css).toMatch(
      /\.example-preview[^{]*\{[^}]*opacity\s+var\(--site-duration-popover\)\s+var\(--site-ease-out\)/s,
    );
    expect(css).toMatch(/\.example-preview\.fade-out[^{]*\{[^}]*opacity:\s*0/s);
    expect(css).toMatch(/\.example-preview\.fade-out[^{]*\{[^}]*pointer-events:\s*none/s);
    expect(css).not.toMatch(/\.live-host[^{]*\{[^}]*transition/s);
  });

  it("keeps the example preview until fade-out completes", () => {
    expect(frame).toMatch(/shellVisible/);
    expect(frame).toMatch(/ontransitionend/);
    expect(frame).toMatch(/\{#if shellVisible\}/);
  });
});
