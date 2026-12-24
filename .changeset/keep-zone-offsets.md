---
"@ggts-sh/spec": patch
"@ggts-sh/core": patch
---

The parser of local times keeps the UTC offsets of up to 8 time zones, not only of the last one. A chart with two time zones, or two charts with different zones on one page, no longer searches these offsets again for each column. For 2,000 rows over 10 years in two zones, a render takes 4 ms instead of 16 ms in Node.
