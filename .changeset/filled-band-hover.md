---
"@ggts-sh/core": patch
---

Make hover in `xy` and `y` mode faster on charts with long filled areas, such as ribbons, areas, and density ridges. The search now examines only the vertices near the pointer. Before, it examined all vertices of the area for each query. The result of each query is the same.

Migration: none.
