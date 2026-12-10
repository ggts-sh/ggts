---
"@ggts-sh/react": patch
---

Fix declarative layers in `@ggts-sh/react` so that a chart publishes and paints only props that React committed. A suspended transition can no longer leak a sibling's pending layer props into an urgent update. A render that React discards can no longer leave a duplicate layer, so React 18 StrictMode in development keeps one layer per child. A plain mount now runs the pipeline and calls `onrender` once, not twice.

Migration: none.
