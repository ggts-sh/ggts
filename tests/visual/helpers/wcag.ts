import type { Page } from "@playwright/test";
import type axe from "axe-core";

/**
 * The WCAG A and AA violations that axe finds on the page. The test adds the
 * source of axe with `addInitScript`, which bypasses the CSP of the page.
 */
export function wcagViolations(page: Page): Promise<unknown[]> {
  return page.evaluate(async () => {
    const runner = (globalThis as typeof globalThis & { axe: typeof axe }).axe;
    const result = await runner.run(document, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
    });
    return result.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map((node) => `${node.target.join(" ")} ${node.failureSummary ?? ""}`),
    }));
  });
}
