---
"@ggts-sh/core": patch
"@ggts-sh/svelte": patch
"@ggts-sh/react": patch
---

Charts that do not install the temporal runtime no longer include the code that only the runtime can reach: planned date axis ticks, and the reports for values that an explicit date parser rejects. A scatter chart is about 1.1 KB smaller (gzip) in the default, lean, and headless entries. Behavior does not change.
