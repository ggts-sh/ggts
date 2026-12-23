---
"@ggts-sh/spec": minor
---

Numeric linear and binned position scales now accept a BCP 47 `locale` option. Default ticks, explicit numeric label formats, and axis readouts use localized digits, grouping, decimal separators, percent signs, and SI labels through `Intl.NumberFormat`; the default remains `en-US`.

Migration: none — additive
