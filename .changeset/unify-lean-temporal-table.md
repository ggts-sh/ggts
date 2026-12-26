---
"@ggts-sh/core": patch
---

Unify table lean parsing, detached position parsing, lean color/style column parsing, and lean `inferFieldType` onto the shared `@ggts-sh/spec/temporal-core` single-pass classifier. Pure ISO, pure `Date`, and mixed `Date`/ISO columns now classify as temporal with exact clock precision, numeric strings and mixed invalid strings stay non-temporal, censored non-temporal lean color/style columns stay NaN, non-UTC timezones fail consistently without the runtime, and explicit non-auto parsers still fail without the full runtime.

Also eliminate double coercion on detached non-temporal position arrays, stop `ColumnTable.parsed()` from mutating `#typeCache`, avoid discarded typed-array allocations in `inferFieldType`, increment `runtimeGeneration` on every distinct temporal runtime installation, remove unused `layerTables` from temporal preflight, and replace JSON-stringified preflight cache keys with canonical parser request keys.

Migration: none — internal lean temporal unification, `ColumnTable` caching fix, runtime-generation invalidation fix, and preflight key cleanup.
