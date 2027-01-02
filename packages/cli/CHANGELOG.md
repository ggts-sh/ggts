# @ggts-sh/cli

## 1.0.0

### Major Changes

- 078fade: Release ggts `1.0.0` across `@ggts-sh/spec`, `@ggts-sh/core`, `@ggts-sh/compose`, `@ggts-sh/svelte`, `@ggts-sh/react`, `@ggts-sh/cli`, and `@ggts-sh/skill`.

  - Public root and subpath exports follow Semantic Versioning ([ADR-0027](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0027-semantic-versioning.md)); JSDoc marks exceptions `@experimental` or `@deprecated`. Cross-package helpers live in `@ggts-sh/{spec,core,compose}/internal` outside SemVer, keeping root entries to public API ([ADR-0028](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0028-internal-entries.md)).
  - Lock `PortableSpec` JSON Schema `v1` (`https://ggts.sh/schema/v1.json`, with `v0.json` as an alias). Ship `validate()` and `lintSpec()` structured diagnostics, DOM-free headless SVG rendering, hybrid SVG/canvas rendering, and the `ggts check` and `ggts render` CLI loop.
  - Align React and Svelte 5 `Coord*` exports (including `CoordCartesian`, `CoordEqual`, and `CoordTransform`), order dodged bars, columns, boxplots, and violins by trained discrete color or fill scale domain across categories, and stop installing the temporal runtime on barrel import: date scale components call `installTemporal()` on render so unbundled SSR and bundled builds produce identical axes. Charts without a date scale component that parse non-ISO dates or format date ticks must call `installTemporal()`.

  Migration: <https://ggts.sh/guide/changelog>

### Patch Changes

- Updated dependencies [00100fa]
- Updated dependencies [a962a3c]
- Updated dependencies [c01e487]
- Updated dependencies [bb6311c]
- Updated dependencies [7036579]
- Updated dependencies [078fade]
  - @ggts-sh/core@1.0.0

## 0.65.0

### Minor Changes

- 7450df8: Remove the exports that only ggts used from the root entries: TypeBox schemas,
  reference tables, limit constants, palette arrays, single pipeline steps, and
  helpers of the adapters. Components, builders, validators, `runPipeline()`,
  `renderToSVGString()`, `registerAll()`, and the CLI are unchanged.

  `@ggts-sh/react` now exports `COMPOSITION_DIAGNOSTIC_CATALOG` and the types of the
  diagnostics that `ondiagnostic` receives.

  Migration: <https://ggts.sh/guide/upgrading#root-entries-export-only-the-public-api>

### Patch Changes

- e1bf885: Remove the `@lifecycle` comments from the package entry points. The packages
  follow Semantic Versioning, and `@experimental` or `@deprecated` marks an
  exception on the export itself. The skill links to the defaults-editions section
  of the production guide.

  Migration: none — internal comments and skill text; no export changes.

- Updated dependencies [7450df8]
- Updated dependencies [e1bf885]
  - @ggts-sh/core@0.65.0

## 0.64.1

### Patch Changes

- Updated dependencies [298de67]
- Updated dependencies [a41a34f]
- Updated dependencies [88fd382]
- Updated dependencies [1198905]
  - @ggts-sh/core@0.64.1

## 0.64.0

### Patch Changes

- Updated dependencies [74f6f52]
- Updated dependencies [a91d592]
- Updated dependencies [a8fb00f]
- Updated dependencies [88587b3]
  - @ggts-sh/core@0.64.0

## 0.63.0

### Patch Changes

- Updated dependencies [f476b10]
- Updated dependencies [d50c93e]
  - @ggts-sh/core@0.63.0

## 0.62.0

### Minor Changes

- 4c64c57: Add `--id-prefix PREFIX` to `ggts render` (and `ggts check`) so rendered SVGs namespace their clip-path, gradient, filter, and strip-clip ids instead of colliding when multiple charts share one HTML document.

  The flag forwards `{ idPrefix }` to `sceneToSVGString`, matching `renderToSVGString(..., { idPrefix })`. Omitted or empty, ids stay `gg-*` and output stays byte-identical.

  Migration: none — additive

### Patch Changes

- Updated dependencies [4c64c57]
  - @ggts-sh/core@0.62.0

## 0.61.0

### Patch Changes

- Updated dependencies [0dafdf3]
- Updated dependencies [0615ac9]
- Updated dependencies [95dd2d2]
- Updated dependencies [59edc89]
- Updated dependencies [f32f0d2]
- Updated dependencies [5bd4296]
- Updated dependencies [1685fba]
- Updated dependencies [e25d6d6]
- Updated dependencies [220f6e6]
- Updated dependencies [4c3b8a6]
- Updated dependencies [05b7ee8]
- Updated dependencies [8995c3f]
- Updated dependencies [7e3fd41]
- Updated dependencies [fe9f955]
- Updated dependencies [1f7a6c3]
- Updated dependencies [6b17c63]
  - @ggts-sh/core@0.61.0

## 0.60.0

### Patch Changes

- Updated dependencies [905c24f]
- Updated dependencies [905c24f]
- Updated dependencies [905c24f]
- Updated dependencies [905c24f]
  - @ggts-sh/core@0.60.0

## 0.59.2

### Patch Changes

- Updated dependencies [2dbbb17]
- Updated dependencies [a2b7ae5]
- Updated dependencies [822d154]
- Updated dependencies [7acf087]
- Updated dependencies [ac6e244]
- Updated dependencies [a13586a]
- Updated dependencies [c5065d0]
- Updated dependencies [2f647e6]
- Updated dependencies [2508ef1]
- Updated dependencies [52901d4]
- Updated dependencies [9d87c64]
- Updated dependencies [55cff43]
- Updated dependencies [99013e0]
- Updated dependencies [233a828]
- Updated dependencies [20d7c4e]
- Updated dependencies [dc4d786]
- Updated dependencies [72b172d]
- Updated dependencies [2f887a5]
- Updated dependencies [400dc93]
- Updated dependencies [c2af424]
- Updated dependencies [379dcd2]
- Updated dependencies [828b010]
- Updated dependencies [d392132]
- Updated dependencies [edfafc6]
- Updated dependencies [4b2f444]
- Updated dependencies [c4f42a2]
- Updated dependencies [d0e18e0]
- Updated dependencies [8a18236]
  - @ggts-sh/core@0.59.2

## 0.59.1

### Patch Changes

- Updated dependencies [adeb08b]
- Updated dependencies [43eb669]
- Updated dependencies [aaf6731]
- Updated dependencies [2a1192e]
- Updated dependencies [d518898]
- Updated dependencies [2a3b774]
- Updated dependencies [5064b49]
- Updated dependencies [283a583]
- Updated dependencies [47d0d1c]
- Updated dependencies [13b361b]
- Updated dependencies [92fc6e4]
- Updated dependencies [020c4aa]
- Updated dependencies [626502e]
- Updated dependencies [fdeed2c]
- Updated dependencies [f1db1c6]
- Updated dependencies [6ce54c4]
- Updated dependencies [2d0c3c4]
- Updated dependencies [3fa972a]
- Updated dependencies [a6de5bf]
- Updated dependencies [8eef409]
- Updated dependencies [2aa7d3a]
  - @ggts-sh/core@0.59.1

## 0.59.0

### Patch Changes

- Updated dependencies [fcb0a9d]
- Updated dependencies [7520d11]
- Updated dependencies [08aa95a]
- Updated dependencies [ccbb3ee]
  - @ggts-sh/core@0.59.0

## 0.58.1

### Patch Changes

- 3f7a70a: Prevent `ggts render` from truncating piped SVG output larger than 64 KiB by allowing Node to drain stdout before exiting.

  Migration: none.

- Updated dependencies [1a795af]
- Updated dependencies [5fca2c6]
- Updated dependencies [89a3bb9]
- Updated dependencies [cae57dd]
- Updated dependencies [b9c9a11]
- Updated dependencies [a5a78d5]
- Updated dependencies [f2fcf9a]
- Updated dependencies [6487b5e]
- Updated dependencies [ac61776]
- Updated dependencies [14ec109]
- Updated dependencies [994009c]
- Updated dependencies [af9b112]
- Updated dependencies [9232eb8]
- Updated dependencies [07677a7]
  - @ggts-sh/core@0.58.1

## 0.58.0

### Patch Changes

- Updated dependencies [e685aeb]
- Updated dependencies [04008f3]
- Updated dependencies [87d7485]
- Updated dependencies [a8f8574]
- Updated dependencies [1844874]
- Updated dependencies [6f0e7da]
- Updated dependencies [ac2a97a]
- Updated dependencies [d4d0130]
- Updated dependencies [e297945]
- Updated dependencies [0814ae0]
- Updated dependencies [3ca6343]
- Updated dependencies [2c9681c]
- Updated dependencies [6771692]
- Updated dependencies [1247f96]
- Updated dependencies [463e34f]
- Updated dependencies [0dde032]
- Updated dependencies [75fb0ce]
- Updated dependencies [7639675]
  - @ggts-sh/core@0.58.0

## 0.57.0

### Patch Changes

- Updated dependencies [68b758e]
- Updated dependencies [84bfacb]
- Updated dependencies [b4f1563]
  - @ggts-sh/core@0.57.0

## 0.56.1

### Patch Changes

- Updated dependencies [c0135d2]
- Updated dependencies [8e1c54c]
- Updated dependencies [7736fa0]
- Updated dependencies [17c9a70]
- Updated dependencies [f935780]
  - @ggts-sh/core@0.56.1

## 0.56.0

### Minor Changes

- 0658348: Add `theme.yTitlePosition: "rotated" | "top"`. The `"top"` option draws the vertical-axis title horizontally above the panel grid and reclaims the rotated title's left-margin gutter in single-panel and faceted plots. The default and explicit `"rotated"` option preserve existing output.

  Migration: https://ggts.sh/guide/upgrading

- fd04907: Add `theme.titlePosition` and `theme.captionPosition` with `"plot" | "panel"` alignment, plus `theme.captionAlign: "left" | "right"`. Appearance edition 4 aligns web-native captions left by default; edition-3 specs and print-parity themes keep right alignment. Titles, subtitles, and captions now wrap losslessly into measured SVG lines at narrow widths, with matching layout space in headless, React, and Svelte rendering.

  Migration: https://ggts.sh/guide/upgrading

- a5ab37d: Add `position="repel"` to text and label geoms with deterministic measured one-axis relaxation, optional leader segments, and reserved right-edge label gutters. Text and label geoms now support `stat="manual"`, including `fun="last"` for endpoint labels.

  Migration: none — additive. Existing specs and layouts are unchanged unless they opt into `position="repel"`.

- 4ce8ffd: Add endpoint-pinned position breaks with collision-aware `includeEndpoints` and inward edge-tick anchors. Add the compact `sparkline` theme and `ThemeSparkline` component, with applicable panel and axis-title advisories for microcharts and four-digit year axes (#2093).

  Migration: none — additive; existing specs continue to render without opting into the new scale options or theme.

### Patch Changes

- Updated dependencies [96f56b2]
- Updated dependencies [cf6c7a4]
- Updated dependencies [0658348]
- Updated dependencies [f99dec0]
- Updated dependencies [fd04907]
- Updated dependencies [a5ab37d]
- Updated dependencies [1be4615]
- Updated dependencies [4ce8ffd]
  - @ggts-sh/core@0.56.0

## 0.55.0

### Patch Changes

- Updated dependencies [b97a717]
  - @ggts-sh/core@0.55.0

## 0.54.0

### Patch Changes

- Updated dependencies [bcb0985]
- Updated dependencies [76a2d13]
- Updated dependencies [6a141aa]
- Updated dependencies [acd24d2]
  - @ggts-sh/core@0.54.0

## 0.53.0

### Patch Changes

- Updated dependencies [0c77ce9]
- Updated dependencies [a3e9c71]
  - @ggts-sh/core@0.53.0

## 0.52.0

### Patch Changes

- Updated dependencies [15dc773]
  - @ggts-sh/core@0.52.0

## 0.51.2

### Patch Changes

- Updated dependencies [9913ddf]
  - @ggts-sh/core@0.51.2

## 0.51.1

### Patch Changes

- @ggts-sh/core@0.51.1

## 0.51.0

### Patch Changes

- Updated dependencies [a318ec0]
- Updated dependencies [0ce332d]
  - @ggts-sh/core@0.51.0

## 0.50.0

### Patch Changes

- Updated dependencies [138f3b5]
  - @ggts-sh/core@0.50.0

## 0.49.1

### Patch Changes

- Updated dependencies [24a6c5f]
- Updated dependencies [e361bd6]
- Updated dependencies [f9ae757]
- Updated dependencies [a1fa157]
- Updated dependencies [25a27d2]
- Updated dependencies [547c8cb]
- Updated dependencies [1464895]
- Updated dependencies [b170e2d]
- Updated dependencies [27a52e5]
- Updated dependencies [672606d]
- Updated dependencies [b0c75f9]
- Updated dependencies [43ff6f0]
- Updated dependencies [c8f69da]
- Updated dependencies [fdda805]
- Updated dependencies [7cdbda8]
- Updated dependencies [1c607e1]
- Updated dependencies [9a4b700]
- Updated dependencies [206f6a7]
- Updated dependencies [2f5df4f]
- Updated dependencies [d23df7f]
  - @ggts-sh/core@0.49.1

## 0.49.0

### Patch Changes

- Updated dependencies [eceb215]
- Updated dependencies [4cdc6ee]
  - @ggts-sh/core@0.49.0

## 0.48.3

### Patch Changes

- @ggts-sh/core@0.48.3

## 0.48.2

### Patch Changes

- Updated dependencies [0778dba]
- Updated dependencies [4c48a38]
- Updated dependencies [d4b3d6e]
- Updated dependencies [0e6ec1b]
- Updated dependencies [295bcb9]
- Updated dependencies [d6a3020]
  - @ggts-sh/core@0.48.2

## 0.48.1

### Patch Changes

- Updated dependencies [ce6e8d4]
- Updated dependencies [1895671]
- Updated dependencies [1789dd4]
- Updated dependencies [d4d2d3e]
- Updated dependencies [2c682e8]
- Updated dependencies [fd27a43]
- Updated dependencies [e217bb4]
- Updated dependencies [0723e4a]
  - @ggts-sh/core@0.48.1

## 0.48.0

### Patch Changes

- Updated dependencies [0747ef9]
- Updated dependencies [3a31b29]
- Updated dependencies [c271088]
  - @ggts-sh/core@0.48.0

## 0.47.0

### Patch Changes

- Updated dependencies [00e1f32]
  - @ggts-sh/core@0.47.0

## 0.46.0

### Patch Changes

- Updated dependencies [d13aa0b]
  - @ggts-sh/core@0.46.0

## 0.45.0

### Patch Changes

- Updated dependencies [5d793ac]
- Updated dependencies [e5a62ce]
  - @ggts-sh/core@0.45.0

## 0.44.0

### Patch Changes

- Updated dependencies [0042a00]
- Updated dependencies [1ce2b48]
- Updated dependencies [50ffc5e]
  - @ggts-sh/core@0.44.0

## 0.43.2

### Patch Changes

- Updated dependencies [ca0841c]
- Updated dependencies [18412d6]
  - @ggts-sh/core@0.43.2

## 0.43.1

### Patch Changes

- Updated dependencies [866a052]
- Updated dependencies [3e1cf25]
  - @ggts-sh/core@0.43.1

## 0.43.0

### Minor Changes

- b68b75c: Share interaction behavior between React and Svelte, render React charts during SSR, and qualify both adapters as installed packages. Add typed React grammar children and complete framework examples.

  Add `ggts check` and `ggts render`, move teaching datasets to `@ggts-sh/core/data` with the Svelte compatibility export, and document the shared agent sandbox workflow in one skill package.

  Rename all seven packages from `@ggsvelte/*` to `@ggts-sh/*`, rename the Svelte migration executable to `ggts-codemod`, and serve documentation at `https://ggts.sh`. Existing old-scope installations remain available.

  Migration: https://ggts.sh/guide/upgrading#0-42-to-0-43

### Patch Changes

- Updated dependencies [b68b75c]
  - @ggts-sh/core@0.43.0

## 0.42.0

### Patch Changes

- @ggsvelte/core@0.42.0

## 0.41.0

### Patch Changes

- Updated dependencies [4edbf48]
  - @ggsvelte/core@0.41.0

## 0.40.0

### Minor Changes

- d798f17: Add Crameri v8.0.1 categorical `*S` palettes and cyclic `*O` ramps. Cyclic schemes need an explicit domain period and wrap out-of-bounds.

  Migration: none — additive

### Patch Changes

- Updated dependencies [d798f17]
- Updated dependencies [23ac1af]
- Updated dependencies [5e7dd00]
  - @ggsvelte/core@0.40.0

## 0.39.0

### Patch Changes

- Updated dependencies [799be44]
  - @ggsvelte/core@0.39.0

## 0.38.2

### Patch Changes

- Updated dependencies [18b49bd]
- Updated dependencies [488756c]
  - @ggsvelte/core@0.38.2

## 0.38.1

### Patch Changes

- Updated dependencies [8e99a6f]
- Updated dependencies [fa8f552]
- Updated dependencies [f6cc615]
- Updated dependencies [fa38a7e]
- Updated dependencies [7d2320b]
  - @ggsvelte/core@0.38.1

## 0.38.0

### Patch Changes

- Updated dependencies [fe365d1]
- Updated dependencies [eded7a2]
- Updated dependencies [b3280eb]
  - @ggsvelte/core@0.38.0

## 0.37.1

### Patch Changes

- Updated dependencies [0de1c9c]
- Updated dependencies [f390b78]
- Updated dependencies [9ca1d4e]
- Updated dependencies [0d5b6f7]
- Updated dependencies [7a5b1a8]
- Updated dependencies [d22be72]
  - @ggsvelte/core@0.37.1

## 0.37.0

### Patch Changes

- Updated dependencies [8cf6e4e]
  - @ggsvelte/core@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [fa6f795]
  - @ggsvelte/core@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [5dea633]
  - @ggsvelte/core@0.35.0

## 0.34.4

### Patch Changes

- 8e07451: Fix y-axis title placement: position relative to the panel grid (`gridLeft - titleOffset`) instead of a hardcoded SVG `x=12`, so the title tracks the left margin and clears wide tick labels.
- Updated dependencies [5b6f317]
- Updated dependencies [8e07451]
  - @ggsvelte/core@0.34.4

## 0.34.3

### Patch Changes

- df6cb6a: Fix position-fill tooltips that printed absurd percentages (e.g. "87300%") by publishing post-position proportions as candidate y values, and emit a `percent-labels-out-of-range` advisory when scale labels are percent formats on non-proportion domains.
- Updated dependencies [3b04a07]
- Updated dependencies [df6cb6a]
- Updated dependencies [86964d8]
  - @ggsvelte/core@0.34.3

## 0.34.2

### Patch Changes

- b1e675b: Drop Minard ring-anchor / false linked-selection guidance; teach independent dual panels when series cardinalities differ.

  Migration: none — skill reference only.

- Updated dependencies [b1e675b]
  - @ggsvelte/core@0.34.2

## 0.34.1

### Patch Changes

- f93cc00: Document Minard-class ring-anchor points in multi-layer hit hygiene guidance.

  Migration: none — skill reference only.

- Updated dependencies [f93cc00]
  - @ggsvelte/core@0.34.1

## 0.34.0

### Patch Changes

- Updated dependencies [cbb25bb]
  - @ggsvelte/core@0.34.0

## 0.33.0

### Minor Changes

- f1aa36d: # CLI host inspect intent (`--inspect`) closes the agent interaction gap

  Agents that only run `ggsvelte-render` never saw inspect×geom advisories
  (`INTERACTION_INSPECT_X_ON_COL`, …) because those fired only through Svelte
  `ondiagnostic`. Inspect mode stays host-only (not PortableSpec).

  - `ggsvelte-render --inspect auto|exact|x|y|xy` declares host intent and emits
    bar/col x-guide pure-collector codes on stderr with `source: "interaction"`.
  - Pure collectors and catalog messages for those codes live in `@ggsvelte/core`
    (`collectInspectIntentDiagnostics`, `INSPECT_GEOM_DIAGNOSTIC_CATALOG`); the
    Svelte host re-exports them so host and CLI share one implementation.
  - Alias geoms (`histogram`→`bar`) are rewritten so CLI matches host normalize.
  - Skill + CLI README document what the CLI covers vs host-only interaction.

  Migration: none — additive. Default render without `--inspect` is unchanged.

### Patch Changes

- Updated dependencies [f1aa36d]
- Updated dependencies [f6cad53]
- Updated dependencies [817efae]
  - @ggsvelte/core@0.33.0

## 0.32.1

### Patch Changes

- Updated dependencies [b6a2e33]
  - @ggsvelte/core@0.32.1

## 0.32.0

### Patch Changes

- @ggsvelte/core@0.32.0

## 0.31.2

### Patch Changes

- Updated dependencies [a740c50]
  - @ggsvelte/core@0.31.2

## 0.31.1

### Patch Changes

- @ggsvelte/core@0.31.1

## 0.31.0

### Patch Changes

- Updated dependencies [890a462]
  - @ggsvelte/core@0.31.0

## 0.30.2

### Patch Changes

- @ggsvelte/core@0.30.2

## 0.30.1

### Patch Changes

- @ggsvelte/core@0.30.1

## 0.30.0

### Patch Changes

- Updated dependencies [5249477]
- Updated dependencies [796cb50]
- Updated dependencies [d3250a9]
- Updated dependencies [796cb50]
- Updated dependencies [796cb50]
  - @ggsvelte/core@0.30.0

## 0.29.1

### Patch Changes

- 44124a6: # Elevate tooltip cards on dark, hcdark, 538, economist

  Raise default tooltip surfaces so tips read as floating cards on `dark`,
  `hcdark`, `fivethirtyeight`, and `economist`. Edition-2 dark elevates fill only;
  LEGACY dark elevates `tooltipPaper` only (border stays rgba grid-derived).
  hcdark also brightens tip ink. VR smoke golden `interaction-tooltip-dark.png`
  updates with the dark tip change.

- c851682: # Solarized tooltip surfaces for contrast

  Elevate tooltip cards on `solarized`, `solarizeddark`, `solarized_2`, and
  `solarized_2dark` using adjacent Schoonover base steps so tips no longer match
  the chart panel. Tip ink steps stronger than axis ink (base01/base1) for short
  reading chrome. Light solarized tip text is palette-native near-AA (4.39∶1).

- 5105cdc: # Tooltip overrides in themed() and sticky-when-elevated resolveTheme tips

  `themed()` accepts optional `tooltipPaper` / `tooltipInk` / `tooltipBorder` so
  complete themes can elevate the tip package above pure foundation derivation.

  `resolveTheme` object path uses sticky-when-elevated tip inheritance: named bases
  that store non-derived tip roles keep them when authors only tweak
  typography/accent/etc.; pure themes still re-derive tip from paper/panel/grid.
  Explicit ThemeSpec tip roles still win.

  No built-in problem-theme hex changes in this release slice — those follow in
  separate token PRs.

- Updated dependencies [44124a6]
- Updated dependencies [c851682]
- Updated dependencies [5105cdc]
  - @ggsvelte/core@0.29.1

## 0.29.0

### Minor Changes

- 576fdbf: # Drop Tableau 10, Summer, Winter, and stone schemes

  Migration: <https://ggsvelte.sh/guide/upgrading#removed-tableau-10-summer-winter-and-stone-schemes>

  Remove six categorical schemes (and public `*_PALETTE` constants):
  `tableau10`, `tableau_summer`, `tableau_winter`, `tableau_miller_stone`,
  `tableau_superfishel_stone`, `tableau_nuriel_stone`.

  Prefer `observable10`, `colorblind`, `Dark2`, `pander`, or another remaining
  Tableau scheme (`tableau20`, `tableau_colorblind`, `tableau_jewel_bright`, …),
  or pass an explicit `range`.

  Skill inventory (`SKILL.md`, `references/scales-and-palettes.md`) drops the
  same schemes so agents no longer list them.

### Patch Changes

- Updated dependencies [576fdbf]
  - @ggsvelte/core@0.29.0

## 0.28.0

### Minor Changes

- 3217502: # Drop Accent, Paired, Grey, Google Docs, and Tableau multi-hue schemes

  Migration: <https://ggsvelte.sh/guide/upgrading#removed-accent-paired-grey-google-docs-and-tableau-multi-hue-schemes>

  Remove eight categorical schemes (and public `*_PALETTE` constants where they
  existed): `Accent`, `Paired`, `grey`, `gray`, `gdocs`,
  `tableau_green_orange_teal`, `tableau_red_blue_brown`,
  `tableau_purple_pink_gray`.

  Also remove chart theme `gdocs` and its Svelte shell `ThemeGdocs`.

  `scaleColorGrey()` / `<ScaleColorGrey />` still work by baking an explicit
  greyscale `range` (optional `start`/`end`). They no longer emit
  `scheme: "grey"`. Prefer `Dark2`, `tableau10`, `colorblind`, or `pander` for
  named categorical color; prefer `minimal`, `classic`, or `bw` for themes.

  Skill inventory (`SKILL.md`, `references/scales-and-palettes.md`,
  `references/themes.md`) drops the same schemes and theme so agents no longer
  list them.

- 5531a8d: # Drop spreadsheet/Stata-extra schemes and Excel/Calc/Stata Mono themes

  Migration: <https://ggsvelte.sh/guide/upgrading#removed-spreadsheet-highcharts-and-extra-stata-schemes-and-themes>

  Remove nine categorical schemes and their public `*_PALETTE` constants:
  `stata_s1color`, `stata_s1rcolor`, `stata_mono`, `hc`, `hc_dark`, `calc`,
  `excel`, `excel_fill`, `excel_new`.

  Also remove four chart themes (and their Svelte shells): `stata_mono`
  (`ThemeStatamono`), `calc` (`ThemeCalc`), `excel` (`ThemeExcel`), `excel_new`
  (`ThemeExcelnew`). Nothing with "Excel" remains in the product surface.

  Skill inventory drops the same schemes and themes.

  Switch removed schemes to `stata`, `tableau10`, `Dark2`, or `pander`.
  Switch removed themes to `stata`, `stata_s1color`, `bw`, `classic`, or
  `minimal`.

### Patch Changes

- Updated dependencies [15d7c79]
- Updated dependencies [70c8c82]
- Updated dependencies [89efa48]
- Updated dependencies [3217502]
- Updated dependencies [5531a8d]
- Updated dependencies [6295520]
- Updated dependencies [ef631d6]
  - @ggsvelte/core@0.28.0

## 0.27.0

### Patch Changes

- Updated dependencies [a1184f3]
  - @ggsvelte/core@0.27.0

## 0.26.2

### Patch Changes

- Updated dependencies [b6d495a]
- Updated dependencies [add63a4]
- Updated dependencies [3b5b07f]
  - @ggsvelte/core@0.26.2

## 0.26.1

### Patch Changes

- Updated dependencies [3828c57]
- Updated dependencies [4e775d9]
- Updated dependencies [9b51ddf]
  - @ggsvelte/core@0.26.1

## 0.26.0

### Patch Changes

- Updated dependencies [56b856b]
  - @ggsvelte/core@0.26.0

## 0.25.0

### Patch Changes

- Updated dependencies [36efe51]
- Updated dependencies [7d92209]
- Updated dependencies [8074811]
- Updated dependencies [072640f]
- Updated dependencies [120b5de]
- Updated dependencies [1fbbf45]
- Updated dependencies [d15954d]
- Updated dependencies [7c748ec]
- Updated dependencies [86c36ab]
  - @ggsvelte/core@0.25.0

## 0.24.3

### Patch Changes

- Updated dependencies [a84fd4e]
- Updated dependencies [47a660a]
- Updated dependencies [5d8c5b8]
- Updated dependencies [a8c2292]
  - @ggsvelte/core@0.24.3

## 0.24.2

### Patch Changes

- Updated dependencies [36569c5]
  - @ggsvelte/core@0.24.2

## 0.24.1

### Patch Changes

- 45c6cc9: # Refresh package README front doors

  Migration: none — package README + skill docs only

  Rewrite the npm package READMEs for current APIs; treat them as shipped
  surfaces for changesets and CI; execute TypeScript fences in unit tests. Fix
  skill prose that still called 0.13.0 grammar-prop removal “planned.”

- 06afe2c: # Share frozen band domain across facet guide plans

  Migration: none — internal memory hygiene; guide plan domain contents and freeze contract unchanged.

  Under fixed facet scales, band axis guide plans reused to copy `scale.rawDomain`
  once per panel. Reuse the already-frozen array when present so panels share one
  object. Free scales still get distinct domains because each panel trains its own
  `rawDomain`.

- Updated dependencies [45c6cc9]
- Updated dependencies [06afe2c]
- Updated dependencies [95aa7b2]
  - @ggsvelte/core@0.24.1

## 0.24.0

### Patch Changes

- Updated dependencies [a3de79e]
- Updated dependencies [12da8b8]
- Updated dependencies [8c9685f]
- Updated dependencies [8f75979]
- Updated dependencies [375f0d2]
- Updated dependencies [e28fa5f]
- Updated dependencies [4d23a25]
  - @ggsvelte/core@0.24.0

## 0.23.0

### Minor Changes

- 50e9292: # CLI split: ggsvelte-render moves to @ggsvelte/cli

  The `ggsvelte-render` CLI moves to its own package, `@ggsvelte/cli` (ADR 0022).

  - `@ggsvelte/cli` (new): owns the `ggsvelte-render` bin; depends only on
    `@ggsvelte/core`, so agent sandboxes install the spec feedback loop without
    the Svelte component library. Also re-exports `runCLI`/`CLIIO` for
    spawn-free embedding.
  - `@ggsvelte/svelte` (breaking, pre-1.0 minor): no longer ships the
    `ggsvelte-render` bin. Migrate with `npm install -g @ggsvelte/cli` (or add
    `@ggsvelte/cli` as a dependency) — the command name and behavior are
    unchanged. `ggsvelte-codemod` still ships with `@ggsvelte/svelte`.
  - `@ggsvelte/core`: the `--version` help text no longer names
    `@ggsvelte/svelte`; `runCLI` reports the version its caller passes.

  Migration: <https://ggsvelte.sh/guide/upgrading#cli-moved-to-ggsvelte-cli>

### Patch Changes

- Updated dependencies [50e9292]
- Updated dependencies [1d68bcc]
- Updated dependencies [322bc60]
- Updated dependencies [97f739a]
- Updated dependencies [8987d9c]
- Updated dependencies [ccdab47]
- Updated dependencies [c8d7484]
- Updated dependencies [e57bdbf]
- Updated dependencies [9e43af7]
- Updated dependencies [488f170]
- Updated dependencies [a54207b]
- Updated dependencies [9ae7909]
- Updated dependencies [4870c0c]
- Updated dependencies [146c2c8]
  - @ggsvelte/core@0.23.0

## 0.22.0

Initial extraction: the `ggsvelte-render` bin moved here from
`@ggsvelte/svelte` so agent sandboxes can install the spec feedback loop
without the Svelte component library. Release history before 0.22.0 lives in
the `@ggsvelte/svelte` changelog.
