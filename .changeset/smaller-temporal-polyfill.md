---
"@ggts-sh/spec": patch
---

`temporal-polyfill` replaces `@js-temporal/polyfill` and `jsbi`. A chart with a date scale is about 27 KB smaller after gzip, and time zone calculations are faster. The type of `temporalImplementation()` now comes from `temporal-polyfill`. Migration: none.
