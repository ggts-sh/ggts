import { expect, type Page } from "@playwright/test";

/**
 * Wait until the page handles input. The prerendered HTML already shows every
 * control, so Playwright can click or press before the listeners exist and the
 * input is lost. SvelteKit adds its route announcer only after hydration.
 */
export async function waitForHydration(page: Page): Promise<void> {
  await expect(page.locator("#svelte-announcer")).toBeAttached();
}
