---
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Make an interval brush faster: a move without `onselect` or `oninteraction` no longer collects the selected rows. In Svelte, a move with a listener no longer builds a record for each selected row.
