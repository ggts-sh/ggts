---
"@ggts-sh/core": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
"@ggts-sh/skill": minor
---

Remove the built-in tool rail (`.gg-tool-rail` / `.gg-plot-controls`) and inline bounds editor (`.gg-bounds-editor`) from `<GGPlot>`, along with the `@ggts-sh/core/interaction` exports `shouldShowToolRail`, `ShowToolRailInput`, `boundsEditorInputForScale`, `BoundsEditorInput`, `BoundsEditorInputForScaleOptions`, `formatBoundsDraft`, `validateBoundsDraft`, `BoundsDraft`, `BoundsDraftErrors`, `BoundsDraftValidation`, `BoundsAxis`, `BoundsAction`, `BoundsInputSource`, and `PreciseBoundsApplyEvent`.

Direct gestures now compose without built-in mode switching: hover inspection stays active alongside point selection, interval selection, and brush zoom; `select` and `zoom` activate their primary gesture by default; and `Delete`/`Backspace` clears the active selection when point or interval selection mode is active. Bind the controlled `tool` prop (`"inspect" | "point" | "select-area" | "zoom-area"`) from your own UI when combining conflicting drag gestures such as interval selection and brush zoom.

Migration: <https://ggts.sh/guide/upgrading#removed-the-built-in-tool-rail>
