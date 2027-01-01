import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "bun:test";

import { EXAMPLES } from "../examples/manifest.js";
import { readPngSize } from "./docs-seo-image.js";
import { canonicalPreviewFilename } from "./gen-gallery-previews.js";

const PREVIEWS = join(import.meta.dir, "..", "apps", "docs", "static", "previews");

/**
 * A preview is a capture of the example's own `?vr` frame (#652/#668), down to the end
 * of the last plot. Another width, or a larger height, is a sign that the preview does
 * not show the example (#656).
 */
describe("gallery previews fit the example frame (#652/#668)", () => {
  for (const entry of EXAMPLES) {
    const filename = canonicalPreviewFilename(entry.id);
    const { vrWidth = 640, vrHeight = 400 } = entry;

    it(`${filename} is ${String(vrWidth)} wide and at most ${String(vrHeight)} high`, () => {
      const path = join(PREVIEWS, filename);
      expect(existsSync(path)).toBe(true);
      const { width, height } = readPngSize(readFileSync(path));
      expect(width).toBe(vrWidth);
      expect(height).toBeLessThanOrEqual(vrHeight);
    });
  }
});
