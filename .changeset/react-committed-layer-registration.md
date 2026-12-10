---
"@ggts-sh/react": patch
---

Fix declarative layers in `@ggts-sh/react` so that a chart publishes and paints only child props that React committed, or that render together with the plot's own props. A suspended transition can no longer leak a sibling's pending layer props into an urgent update. A render that React discards can no longer leave a duplicate layer, so React 18 StrictMode in development keeps one layer per child. A model that a child commit replaces is not painted, does not reach `onrender`, and does not keep its palette slots. A plain mount now calls `onrender` once, not twice.

Migration: none.
