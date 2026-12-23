---
"@ggts-sh/cli": patch
---

Prevent `ggts render` from truncating piped SVG output larger than 64 KiB by allowing Node to drain stdout before exiting.

Migration: none.
