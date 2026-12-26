---
"@ggts-sh/spec": minor
"@ggts-sh/core": minor
---

Export `cellToNumber`, `encodeKey`, `STAT_Y_COLUMNS`, and `STAT_COLOR_COLUMNS` from `@ggts-sh/spec` and re-export `STAT_Y_COLUMNS` and `STAT_COLOR_COLUMNS` from `@ggts-sh/core` (alongside existing `cellToNumber` and `encodeKey` re-exports), removing duplicate implementations across both packages. Own per-pass temporal parse and decision caches directly on `FieldEvidenceEntry`, tag `ChannelFieldUse` with explicit `layerIndex` (removing `unionFieldEvidence` and path-regex extraction), move `temporalGuideTypeMismatchError` into `structural-gate.ts`, and guard circular object references in `jsonDepth` and temporal evidence formatting.

Migration: none — additive.
