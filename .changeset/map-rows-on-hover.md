---
"@ggts-sh/react": patch
---

A pointer move no longer compares the rows of a map in the `layers` prop. With 100,000 coordinates, a move takes 1.8 ms instead of 11.7 ms.
