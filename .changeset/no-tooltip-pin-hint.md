---
"@ggts-sh/core": patch
---

Default tooltips no longer print a "Click to pin" footer or a `· pin to inspect all` overflow suffix; overflow reads `+N more` and click/keyboard pinning still works. The experimental `shouldShowTooltipPinHint` and `TooltipPinHintInput` exports are removed from `@ggts-sh/core/interaction`, and the experimental `/lean` `Tooltip` component drops its now-unused `pin` and `tooltipBorder` props. Migration: none — internal default chrome cleanup (experimental surface).
