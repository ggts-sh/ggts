---
"@ggts-sh/spec": minor
"@ggts-sh/core": patch
---

Publish the polyfill-free, TypeBox-free `@ggts-sh/spec/temporal-core` subpath owning fast-reject ISO/UTC parsing (`parseIsoUtc`), shared temporal constants and rules (`MONTH_DAY_REFERENCE_YEAR`, `UTC_TIMEZONE_ALIASES`, `isLeapYear`, `kindReducesFullValue`), timezone validity cache invalidation on `Temporal` implementation swaps, and single-pass lean column classification (`classifyLeanTemporalColumn`, `parseLeanTemporalColumn`). Remove `@ggts-sh/core`'s duplicate ISO epoch parser and consume `@ggts-sh/spec/temporal-core`.

Migration: none — additive.
