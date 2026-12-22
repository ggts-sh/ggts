---
"@ggts-sh/react": patch
---

Keep the keys of a stored interval between pointer moves. A chart with a stored interval and many points now answers a pointer move without a new scan of all points.

Migration: none — internal performance optimization; no public API changes.
