---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

With an `onselect` or `oninteraction` listener, a move of an interval brush takes about half the time. The selection reads only the source rows of the marks, and no other facts of them.

Migration: none — internal performance work.
