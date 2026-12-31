import { expect, test } from "@playwright/test";

import { contrastRatio } from "./helpers/contrast";
import { settleVisualState } from "./helpers/deterministic";

for (const theme of ["light", "dark"] as const) {
  test(`interaction tool labels meet AA contrast in ${theme} mode`, async ({ page }) => {
    // No ?vr: keep page chrome so body background is the real site surface.
    // Example detail pages are intent-gated; settleVisualState loads the chart.
    await page.goto(`/examples/interaction/brush-zoom?theme=${theme}`);
    await settleVisualState(page);

    const pageBackground = await page
      .locator("body")
      .evaluate((body) => getComputedStyle(body).backgroundColor);
    for (const name of ["Inspect", "Select area"]) {
      const foreground = await page
        .getByRole("button", { name, exact: true })
        .evaluate((button) => getComputedStyle(button).color);
      expect(
        contrastRatio(foreground, pageBackground),
        `${name} contrast in ${theme} mode`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
}
