// Component tests: vitest 4 browser mode, Playwright's three browser engines —
// the same harness pattern as the retired spikes/browser suites. Versions are
// pinned together with the CI Playwright container (asserted in CI).
import { fileURLToPath } from "node:url";

import { svelte } from "@sveltejs/vite-plugin-svelte";
import { coverageBase } from "./vitest.coverage.js";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

import { diagnosticPlaywright } from "./tests/helpers/browser-diagnostics.js";
import { ggplotSsrEndpoint } from "./tests/helpers/ggplot-ssr-endpoint.js";

export default defineConfig({
  plugins: [svelte(), ggplotSsrEndpoint()],
  resolve: {
    dedupe: ["svelte"],
    // tests/legend/color-example.test.ts renders a file from examples/, which
    // imports the published name. Resolve that name to the source: this suite
    // tests the source, and dist/ is not built in its CI jobs. An unresolved
    // import also stops Vite's dependency scan for every other test.
    alias: [
      {
        find: /^@ggts-sh\/svelte$/,
        replacement: fileURLToPath(new URL("./src/lib/index.ts", import.meta.url)),
      },
    ],
  },
  // Every test file loads its modules again in a new iframe, so module requests
  // are most of the run time. Pre-bundle each entry that the tests or
  // src/lib import: an entry that is not in this list adds its relative imports
  // as separate requests.
  // One svelte runtime only: list the svelte entries and
  // @testing-library/svelte-core together, so they share the pre-bundled
  // chunks. If one of them loads the source copy, there are two runtimes and
  // effect_orphan errors.
  optimizeDeps: {
    include: [
      "@ggts-sh/core",
      "@ggts-sh/core/canvas",
      "@ggts-sh/core/data",
      "@ggts-sh/core/dom",
      "@ggts-sh/core/export",
      "@ggts-sh/core/headless",
      "@ggts-sh/core/headless/register",
      "@ggts-sh/core/interaction",
      "@ggts-sh/core/internal",
      "@ggts-sh/core/svg-live",
      "@ggts-sh/core/temporal",
      "@ggts-sh/compose",
      "@ggts-sh/compose/internal",
      "@ggts-sh/spec",
      "@ggts-sh/spec/internal",
      "@ggts-sh/spec/portable",
      "svelte",
      "svelte/internal/client",
      "svelte/internal/disclose-version",
      "svelte/internal/flags/async",
      "svelte/internal/flags/legacy",
      "svelte/reactivity",
      "svelte/store",
      "@testing-library/svelte-core",
      // A package that Vite finds during the run makes it reload the page, and
      // the test file that is loading fails to import.
      "@total-typescript/shoehorn",
      "axe-core",
    ],
  },
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/**/*.ssr.test.ts"],
    retry: process.env.CI === "true" ? 1 : 0,
    // Keep per-file isolate (selection-state and friends rely on clean module
    // state). Cap concurrent browser workers in CI so GH-hosted runners do not
    // open dozens of isolated iframes under coverage-v8, which flakes as:
    //   - Failed to fetch dynamically imported module (...test.ts / coverage-v8/browser)
    //   - Cannot connect to the iframe
    // (Storybook vitest-addon CI FAQ; seen on Version Packages #440).
    maxWorkers: process.env.CI === "true" ? 2 : undefined,
    // CI also sets VITEST_CHROMIUM_GC_DISK_THRESHOLD_GB (see
    // .github/workflows/ci-component-svelte.yml). Chromium holds file
    // descriptors for every module an iframe loads until a garbage collection
    // runs. Without it a shard can lose its browser (issue #1924).
    // Opt-in via --coverage. Browser collection runs on Chromium only
    // (v8-over-CDP); invoke with --project chromium so firefox/webkit
    // are not asked to report coverage.
    coverage: {
      ...coverageBase,
      reportsDirectory: "coverage/browser",
      // The codemod is a node-only build tool: it imports svelte/compiler and
      // walks source text, and nothing in a browser component test can reach
      // it. Its own suite lives in the SSR lane (tests/codemod/*.ssr.test.ts),
      // which CI runs without --coverage because coverage-v8 cannot collect
      // under bun there. Leaving it in this denominator would tax the browser
      // threshold with ~400 statements the browser lane can never execute.
      exclude: ["src/lib/codemod/**"],
      // Browser-only gate: keep thresholds on this config (not coverageBase)
      // so the structurally-low SSR report is not blocked. Values sit ≥5pp
      // under current mature browser totals to ratchet regressions without
      // flake. CI runs chromium with --coverage (same thresholds) and uploads lcov.
      thresholds: {
        statements: 90,
        branches: 80,
        functions: 90,
        lines: 90,
      },
    },
    browser: {
      enabled: true,
      // GGTS_BROWSER_DIAGNOSTICS=1 adds [browser-diag] log lines for issue #1924.
      provider:
        process.env.GGTS_BROWSER_DIAGNOSTICS === "1" ? diagnosticPlaywright() : playwright(),
      headless: true,
      screenshotFailures: true,
      screenshotDirectory: "test-results/screenshots",
      trace: {
        mode: "on-first-retry",
        tracesDir: "test-results/traces",
        screenshots: true,
        snapshots: false,
      },
      instances: [{ browser: "chromium" }, { browser: "firefox" }, { browser: "webkit" }],
    },
  },
});
