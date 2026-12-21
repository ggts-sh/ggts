---
"@ggts-sh/core": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
"@ggts-sh/skill": minor
---

Add x/y crosshair axis readouts and crosshair-only inspection (#2086). `mode="xy"` now paints both axis readouts at the crosshair edges, and every `PlotInspectionChange` carries `axisLabels` (`{ x, y }`), the focus position formatted by the trained axis formatters. A new `crosshair` option on `<Inspect>` / `InspectOptions` (`"x" | "y" | "xy" | "none"`, default follows `mode`) picks the painted guides independently of hit resolution: `crosshair="xy"` with `mode="x"` locks pointer hits to the x axis while painting both guides and readouts. A new `tooltip` option (default `true`) mounts no tooltip card when `false`, so crosshair-only inspection needs no CSS override; pinning, keyboard traversal, and `oninspect` are unchanged.

Migration: none — additive; both new options are optional and `axisLabels` only adds a field to inspection events.
