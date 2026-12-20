import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const docsAppCss = readFileSync(
  join(import.meta.dirname, "../../../../apps/docs/src/app.css"),
  "utf8",
);

describe("docs example-frame chrome bridge (#651)", () => {
  it("publishes toolInactive color override on .gg-example-frame without colliding with mark opacity", () => {
    expect(docsAppCss).toMatch(/\.gg-example-frame\s*\{[^}]*--gg-toolInactive:\s*var\(--muted\)/s);
    expect(docsAppCss).not.toMatch(
      /\.gg-example-frame\s*\{[^}]*--gg-interactionMuted:\s*var\(--muted\)/s,
    );
  });
});
