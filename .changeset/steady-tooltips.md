---
"@ggts-sh/core": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
"@ggts-sh/skill": minor
---

Keep the tooltip visible and steady while the pointer moves.

- Bars, columns, and histograms now have contiguous hit areas. Each area crosses the full panel and ends at the midpoint of the gap to the next bar, so the tooltip passes from bar to bar without a flicker. The space above a short bar shows its tooltip too. Bars in a radial coordinate are not changed.
- The tooltip card follows the pointer. Before, it stayed at the mark and jumped when the next mark was at a different height. For the keyboard and touch it stays beside the mark.
- Only the viewport limits the card. Before, the chart did, and the card changed side in the middle of the chart. The card is now in the browser top layer, so it can extend past a small chart and past a container with `overflow: hidden`.
- A second tap on the same mark closes a tooltip that a tap pinned.

Migration: <https://ggts.sh/guide/upgrading#the-tooltip-follows-the-pointer>
