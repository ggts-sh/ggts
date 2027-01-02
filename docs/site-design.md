# Docs Site Design Contract

ggts is a fast agent-native implementation of the grammar of graphics in TypeScript, inspired by ggplot2.

This document governs the documentation site (`apps/docs`): tokens, typography, surfaces, layout measures, polarity rules, motion allowlist, and editorial copy. Executable token values live in [`apps/docs/src/styles/tokens.css`](../apps/docs/src/styles/tokens.css). Chart-library geometry, themes, palettes, and interaction roles live in [`docs/chart-design.md`](chart-design.md).

Site `--site-*` tokens never override chart-theme defaults or alter an explicit chart theme.

## Register and positioning

- **Register:** editorial monograph paired with technical specimens. Typography and whitespace establish hierarchy; charts carry the color.
- **Canonical positioning:** state `"ggts is a fast agent-native implementation of the grammar of graphics in TypeScript, inspired by ggplot2."` in the site footer, hero framing, metadata, and agent feeds (hero, metadata, and agent-feed migration follows in issues #2405 and #2406).
- **Attribution:** credit ggplot2, hrbrthemes, and ggthemes as inspiration. Never use possessive `ggplot2's` or affiliation-implying headings.

## Typography

All four families are self-hosted WOFF2 files served under `font-src 'self'` with zero network CDN dependency:

| Voice            | Family           | Role                                                                  |
| ---------------- | ---------------- | --------------------------------------------------------------------- |
| Display          | Source Serif 4   | Headings (`h1`–`h4`), upright and italic, `font-optical-sizing: auto` |
| Prose and UI     | Inter            | Body copy, navigation, controls, variable weights plus true italic    |
| Code and kickers | IBM Plex Mono    | Code blocks, inline code, breadcrumbs, version tag, tracked kickers   |
| Embedded charts  | Roboto Condensed | Weights `300`, `400`, and `700` declared in base `tokens.css`         |

Declaring Roboto Condensed `300`, `400`, and `700` in base CSS ensures static prerendered SVGs and hydrated live plots match on initial paint without late font injection.

Use `Inter` for compact UI rail labels (`.docs-sidebar h2`, `.on-this-page h2`) where serif headings would crowd navigation labels.

## Surfaces, borders, and accent

- **Light grounds:** warm archival off-white `--site-paper` (`#faf9f6`), lighter `--site-card` (`#fcfbf8`), darker `--site-wash` (`#f0eee8`), distinct `--site-code-paper` (`#f2f0ea`).
- **Dark grounds:** deep charcoal `--site-paper` (`#16181c`), lifted `--site-card` (`#1d2026`), footer/panel `--site-wash` (`#23272e`), recessed `--site-code-paper` (`#101216`). `--site-code-paper` never matches `--site-card` in either mode.
- **Single accent:** slate-teal `--site-accent` (`#0f6b7a` light, `#5cc2d1` dark). Use it for current navigation, prose links, focus rings, active tabs, primary CTA, and the final rising point of the brand mark. Do not introduce a second accent. Visited links keep `--site-accent` with zero `:visited` overrides.
- **Contrast:** body, muted, and accent text maintain `>= 4.5:1` WCAG AA contrast on every surface they occupy; syntax-highlight colors maintain `>= 5:1` on `--site-code-paper`; `--site-control-line` maintains `>= 3:1` against paper, card, and wash.
- **Hairlines and radii:** architectural `0–2px` radii (`--site-radius: 2px`, `--site-card-radius: 2px`) and `1px` `--site-line` hairlines. Reserve `3:1` `--site-control-line` borders for interactive form controls (buttons, inputs, selects), never as heavy card frames around charts.
- **Proof bands:** high-emphasis homepage sections (such as benchmarks) may sit on contrasting dark or tinted bands to separate sections visually without horizontal rules.

## Light and dark chart polarity

- **Editorial charts** (homepage Kyoto hero, homepage multi-surface transfer chart, benchmark charts, and guide figures) map `--gg-*` custom properties to site polarity tokens so light and dark modes match the surrounding page (transfer chart and guide figure polarity migration follows in #2406 and #2412).
- **Specimen charts** (`/themes`, the homepage 4-theme strip, and `/examples` tiles) preserve each theme's authentic paper color. Themes with `paper: "none"` render on their intended light or dark ground rather than a forced white slab.

## Brand mark and favicon

The mark shows Cartesian L-axes and three rising points, with the last point in `--site-accent`. Inner clearance from both vertical and horizontal axes matches (`3px` on the `28px` mark grid; `1.5px` on the `16px` favicon grid). `BrandMark.svelte` accepts a `size` prop so the footer steps down from the `28px` header size. `apps/docs/static/favicon.svg` renders on a solid opaque tile (`rx="2"`) so the mark stays legible across light and dark OS/browser tab chrome.

## Layout, measures, and tables

- **Three-column docs shell:** chapter sidebar, main article, and page contents rail. On narrower screens, the contents rail collapses into a popover and chapter navigation opens in a native dialog.
- **Reading measure:** guide prose articles cap at `42.5rem` (`680px`, `--site-article-max`).
- **Reference width:** Reference pages decouple from the `680px` prose track via `--site-reference-max` (`56rem`) on `.docs-layout--reference` so multi-column Reference tables render past `680px` (remaining `52rem` scoped caps and rounded badges on individual Reference pages are cleaned up in #2410).
- **Tables:** wrap rendered tables in `.table-wrap` (`overflow-x: auto`) so wide multi-column tables scroll inside `.table-wrap` on mobile without overflowing the viewport. Apply `table-layout: fixed` (`50/50` columns) through `.table-compare` to explicit comparison tables (`ggplot2`/`R` vs `ggts`), never to 2-column key-value tables.
- **Section spacing:** separate sections with whitespace and headings. Do not draw rules between sections or under every row of an index list.

## Code blocks, tabs, and agent prompts

- Every standalone code block mounts one copy control in the top-right corner with one label (`Copy code`) and one status live region. Clipboard-denied fallback displays the status message below the code (`copy-status-manual`) so it never covers selectable source text.
- Multi-language `:::code` blocks and `install` fences stack panels in one CSS grid cell so height stays locked to the tallest tab (`0px` vertical layout shift when switching tabs, with or without JavaScript). The `.copy-button` sits inside `.switch-code-bar`, clear of code lines 1–2; transient `Copied` status sits in the bottom-right corner of the panel so it never covers tab labels.
- `<CodeTabs>` keeps its explicit `height` prop or locks to the first tab with `12rem–34rem` scrollable bounds so long JSON specs do not expand the page.
- `:::code` groups carry `data-sync="language"` and `install` groups carry `data-sync="install"` so choosing a tab syncs across matching groups on the page.
- Sticky target switchers (`:::switch`) anchor scroll position: switching from a tall panel to a short panel while the bar is stuck scrolls the switcher top back below `.site-header` so the reader never ends up below the section.
- Agent prompts render in a `.prompt-callout` card with reading typography (`Inter`) and the `Agent prompt` label — never on a code surface or in monospace.
- **Hit-region floor:** interactive docs-shell controls (copy buttons, tab triggers, header actions) keep at least `44x44` CSS-pixel hit regions.

## Motion allowlist

The documentation shell uses short, functional motion with zero continuous loops. Shared tokens live in `:root` in [`apps/docs/src/styles/tokens.css`](../apps/docs/src/styles/tokens.css) (`--site-ease-*`, `--site-duration-*`).

Allowed shell motions:

- edge-docked drawer enter/exit (`transform` and backdrop `opacity`);
- origin-aware popover open (`opacity` and light scale from trigger);
- click-opened search dialog (`opacity` and `scale(0.97)` from center on wide viewports; `opacity` only on the full-viewport mobile dialog);
- press scale on interactive controls (`scale(0.97)`);
- outgoing static chart-shell fade (live plots snap in; marks do not fade);
- opacity icon crossfades on copy controls.

Under `prefers-reduced-motion: reduce` (and `html[data-vr]` / `html[data-visual-test]`), durations drop to `0.01ms`, including `::backdrop` and `::details-content`. Meaning never depends on motion.

## Editorial copy rules

All docs prose, exhibit captions, Reference intros, agent feeds, and READMEs follow these rules:

- **Zero mannered prose:** replace metaphor and flourish with literal statement.
- **Zero adverbs:** delete manner adverbs and intensifiers (`very`, `really`, `just`, `simply`, `actually`, `extremely`, `incredibly`, `truly`, `quite`).
- **Active voice and idiomatic English:** write direct active sentences; do not distort grammar into awkward phrasing to shorten words.
- **Zero soft teaching or novice address:** state the ggts contract, delta, and limit. Do not give textbook lessons or re-teach upstream tools.
- **Zero narrating the visible or code narration:** do not open sections with "This page shows" or labels restating the code fence below.
- **Zero Barnum caveats or fake findings:** state verified limits and real data findings, or stay silent.
- **Domain glossary:** use `mark layers`, `grammar layers`, `prepared plot run`, `semantic viewport`, `semantic projection`, and `datum key`.
- **Empty table cells:** render `—`.

## Rejected patterns

Do not ship:

- heavy `3:1` control borders framing chart cards;
- a second site accent or purple `:visited` links;
- colliding `--site-code-paper` and `--site-card` values in either mode;
- copy buttons overlapping code lines 1–2;
- vertical layout shift when switching code tabs;
- global 50/50 `table-layout: fixed` crushing 2-column key-value tables;
- Reference pages clamped inside the `680px` prose column;
- rules between sections or under every row of a list;
- transparent favicons without opaque tile backing;
- possessive `ggplot2's` framing or unverified roadmap promises.
