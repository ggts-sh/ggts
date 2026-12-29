---
"@ggts-sh/react": minor
---

Non-date React scale components in `@ggts-sh/react` and `@ggts-sh/react/lean`, such as `<ScaleColorBrewer>` and `<ScaleXLog10>`, stop calling `installTemporalWithoutPolyfill()` on import, matching `@ggts-sh/svelte`. Importing `ScaleXLog10` from `@ggts-sh/react/lean` drops from 45,659 B raw / 13,689 B gzip-9 to 2,204 B raw / 925 B gzip-9 (-43,455 B raw / -12,764 B gzip-9). Importing `ScaleColorBrewer` from `@ggts-sh/react` drops from 312,670 B raw / 88,123 B gzip-9 to 275,465 B raw / 77,422 B gzip-9 (-37,205 B raw / -10,701 B gzip-9). Temporal scale components such as `<ScaleXDate>` continue to import `@ggts-sh/core/temporal`.

Migration: <https://ggts.sh/guide/upgrading#non-date-react-scale-components-stop-installing-temporal-formatting>
