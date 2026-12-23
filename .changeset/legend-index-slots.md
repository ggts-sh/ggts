---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Build the index of data keys for the legend faster. This index is made at the first hover, focus, or filter of a legend entry, and again when the data changes while an entry is active.
