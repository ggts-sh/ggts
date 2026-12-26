---
"@ggts-sh/core": patch
---

Fix radial facet scale remapping so panels sharing one axis retain that axis's scale identity when the other axis differs, freeze shared facet tick arrays (`readonly Tick[]` on `AxisResult`), and consolidate facet axis sharing into one internal `FacetAxisSharing` module with downward-only dependencies. Remove internal shallow facet pass-through modules, the internal `layout/panels` re-export shim, and the untyped `ShareAxis` re-export from the layout facade.

Migration: none — internal facet layout consolidation, radial scale-sharing fix, and immutable shared tick arrays.
