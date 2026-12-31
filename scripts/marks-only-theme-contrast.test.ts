import { describe, expect, it } from "bun:test";

import {
  MARKS_ONLY_DARK_SITE_ROLES,
  marksOnlyDarkSiteCssVars,
} from "../apps/docs/src/lib/marks-only-theme-contrast.ts";

describe("marks-only theme contrast (docs dark shell)", () => {
  it("emits host CSS vars for gallery frames only when marks-only + dark", () => {
    expect(marksOnlyDarkSiteCssVars("map", "dark")).toBe(
      [
        `--gg-ink:${MARKS_ONLY_DARK_SITE_ROLES.ink}`,
        `--gg-stripText:${MARKS_ONLY_DARK_SITE_ROLES.stripText}`,
        `--gg-axisText:${MARKS_ONLY_DARK_SITE_ROLES.axisText}`,
        `--gg-axisLine:${MARKS_ONLY_DARK_SITE_ROLES.axisLine}`,
        `--gg-tickColor:${MARKS_ONLY_DARK_SITE_ROLES.tickColor}`,
      ].join(";"),
    );
    expect(marksOnlyDarkSiteCssVars("void", "light")).toBe("");
    expect(marksOnlyDarkSiteCssVars("classic", "dark")).toBe("");
    expect(marksOnlyDarkSiteCssVars(undefined, "dark")).toBe("");
  });
});
