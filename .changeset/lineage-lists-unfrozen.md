---
"@ggts-sh/core": patch
---

Make the first hover of a statistic layer faster in Safari. The lists of source rows behind smooth, density, histogram, and similar marks were frozen, and the JavaScript engine of Safari needs a long time to freeze and to read a frozen list. The lists are the same, but they are not frozen now.

Migration: none for code that follows the types. `lineage.keys()` returns a `readonly` array; do not change it.
