---
"@ggts-sh/core": patch
"@ggts-sh/svelte": patch
"@ggts-sh/react": patch
---

Make production bundles smaller with short names for private properties. The production build of `@ggts-sh/core` shortens property names that no exported type shows. A lean scatter chart shrinks by about 1.3 KB gzip, and a chart with the full default registration by about 1.9 KB. Public names, types, and chart output do not change. A debugger shows the short names in a production bundle.

Migration: none.
