---
"@ggts-sh/core": patch
---

Replace the module-global shared-stat state and 2D density `WeakRef` surface cache with a run-scoped, bounded multi-slot `StatCache` behind an internal `FrameContext` seam. Split 2D density into pure surface computation and contour extraction, pass explicit stat parameters into cache keys instead of filtering hardcoded paint parameter names, and clone `Date` cells, `DataView` values, and cached inputs across multi-layer runs.

Migration: none — internal refactor and cross-run cache leak fix; the exported `registerStatFrame` contract is unchanged.
