---
"@ggts-sh/core": patch
---

Facet panels with free scales now share one axis layout with each earlier panel that has the same domain, not only with the panel before it. Radial facets with `expand: false`, `thetaLimits`, or `rLimits` share one layout too. With dates in a time zone, 100 free panels that repeat 5 domains render in 6 ms instead of 36 ms, and 100 radial panels in 5 ms instead of 55 ms.
