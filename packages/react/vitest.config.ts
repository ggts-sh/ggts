import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Every test file loads its modules again in a new iframe. Pre-bundle each
  // entry that the tests or src import, or its files become separate requests.
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react-dom/server",
      "@testing-library/react",
      "@ggts-sh/compose",
      "@ggts-sh/compose/internal",
      "@ggts-sh/core",
      "@ggts-sh/core/canvas",
      "@ggts-sh/core/dom",
      "@ggts-sh/core/export",
      "@ggts-sh/core/interaction",
      "@ggts-sh/core/internal",
      "@ggts-sh/core/svg-live",
      "@ggts-sh/core/temporal",
      "@ggts-sh/spec",
      "@ggts-sh/spec/internal",
    ],
  },
  test: {
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    exclude: ["tests/**/*.ssr.test.ts"],
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      instances: [{ browser: "chromium" }, { browser: "firefox" }, { browser: "webkit" }],
    },
  },
});
