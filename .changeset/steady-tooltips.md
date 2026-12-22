---
"@ggts-sh/core": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
"@ggts-sh/skill": minor
---

Keep the tooltip visible and steady while the pointer moves.

- Bars, columns, and histograms now have contiguous hit areas. Each area has the full height of the panel and ends at the midpoint of the gap to the next bar, so the tooltip passes from bar to bar without a flicker. The space above a short bar shows its tooltip too.
- The tooltip card follows the pointer. Before, it stayed at the mark and jumped when the next mark was at a different height. For the keyboard and touch it stays beside the mark.
- Only the viewport limits the card. Before, the chart did, and the card changed side in the middle of the chart. The card is now in the browser top layer, so it can extend past a small chart and past a container with `overflow: hidden`.

Migration: the card uses the Popover API, which needs Chrome 114, Firefox 125, or Safari 17. A custom style that gives `.gg-tooltip` a position or a z-index no longer has an effect on paint order. `<Tooltip>` in `@ggts-sh/svelte` accepts an optional `pointer` in scene coordinates; without it, the card stays at the mark.
