---
"@ggts-sh/core": patch
---

Do not match a vertex without a position. `nearest()` on a filled shape with a `NaN` coordinate could return that vertex, with the distance `NaN`. Charts that the pipeline builds have no such vertices, so this concerns only scenes that you write by hand.

Migration: none — bug fix.
