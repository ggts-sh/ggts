import { describe, expect, it } from "bun:test";

import {
  assertGuideCodeContract,
  codeBlocks,
  COMPLETE_SVELTE_SNIPPETS,
} from "./guide-code-contract.ts";
import { GUIDE_PAGES } from "./guide-files.ts";
import { FUEL_ECONOMY_SVELTE_SOURCE, SVELTE_QUICKSTART_SOURCE } from "./agent-quickstart.ts";

describe("guide code truth contract", () => {
  it("rejects unclassified, doubly classified, and unknown complete Svelte blocks", () => {
    expect(() => {
      assertGuideCodeContract("# Bad\n\n```svelte\n<x />\n```", "bad");
    }).toThrow("complete or fragment");
    expect(() => {
      assertGuideCodeContract("```svelte complete fragment\n<x />\n```", "both");
    }).toThrow("exactly one");
    expect(() => {
      assertGuideCodeContract("```svelte complete\n<Unknown />\n```", "unknown");
    }).toThrow("packed snippet registry");
  });

  it("classifies every guide fence and registers every complete Svelte file", () => {
    for (const page of GUIDE_PAGES) {
      expect(() => {
        assertGuideCodeContract(page.markdown, page.slug);
      }).not.toThrow();
      for (const block of codeBlocks(page.markdown)) {
        // Optional on CodeBlock — a fence carrying no complete/fragment flag is
        // exactly the failure this asserts, and saying so beats toContain
        // reporting undefined as a bad classification.
        const { classification } = block;
        if (classification === undefined) {
          throw new Error(`${page.slug}: guide fence has no complete/fragment classification`);
        }
        expect(["complete", "fragment"]).toContain(classification);
      }
    }
  });

  it("builds each complete Svelte file of the guides in the packed consumer", () => {
    expect(COMPLETE_SVELTE_SNIPPETS).toEqual([
      { filename: "src/routes/+page.svelte", source: SVELTE_QUICKSTART_SOURCE },
      { filename: "src/routes/ggplot2/+page.svelte", source: FUEL_ECONOMY_SVELTE_SOURCE },
    ]);
  });
});
