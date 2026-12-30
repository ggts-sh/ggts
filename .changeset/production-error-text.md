---
"@ggts-sh/core": patch
"@ggts-sh/svelte": patch
"@ggts-sh/react": patch
---

Make production bundles smaller with short error text and short private names. Bundlers that set the `production` export condition, such as Vite and webpack, now load a second build of `@ggts-sh/core`. That build has short text for render-time errors, warnings, and diagnostics. The text is a link to the errors reference and the values, for example `https://ggts.sh/guide/errors#invalid-aesthetic-constant size`. The build also has short names for private properties, which a debugger shows. A lean scatter chart shrinks by about 4 KB gzip, and a chart with the default registration by about 6 KB.

Public names, types, chart output, `code`, `path`, and advisories do not change. Registration errors, spec validation errors, and the CLI keep their full text, and so do development servers and Node. Do not match on `message`; match on `code`.

Migration: none.
