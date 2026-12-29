---
"@ggts-sh/spec": patch
---

Compile `PlotSpecSchema` into a hash-consed `$defs` table with O(1) discriminator dispatch, narrow internal TypeBox imports to `typebox/type` and `typebox/schema`, and derive identity `GEOM_DEFAULTS` entries from `KNOWN_GEOMS`. Full bundles shrink by ~256 KB raw (~27 KB gzip) and drop 311 modules while accelerating `validate()`.

Migration: none — internal implementation.
