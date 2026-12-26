---
"@ggts-sh/core": patch
---

Extract `AUTO_MODE_CODE` and `AUTO_MODES` into a zero-dependency leaf module (`candidate-auto-mode.ts`), replace six wide internal Candidate Store context bags with `FilledSpanIndex`, `PointSpatialIndex`, and `ExtendedAabbIndex` (making `snappingFilledClasses` lazy), and remove dead `boxWidths`/`boxHeights` glyph AABB sizing. Migration: none — internal Candidate Store refactor.
