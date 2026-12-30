---
"@ggts-sh/spec": patch
"@ggts-sh/core": patch
"@ggts-sh/compose": patch
---

Let bundlers drop color palettes and name tables that a chart does not use. A lean React scatter chart shrinks by about 3 KB gzip with esbuild, and by about 50 bytes with Vite.

Migration: none.
