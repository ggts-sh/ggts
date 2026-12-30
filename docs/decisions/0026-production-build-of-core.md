# 0026 — Production build of `@ggts-sh/core`

- **Status:** accepted
- **Date:** 2026-12-30
- **Artifacts:** `scripts/build-production.ts`, `scripts/production-build/`,
  `scripts/production-build.test.ts`, the `production` condition in
  `packages/core/package.json`, `/guide/production#error-text-in-production`.

## Context

Error, warning, and diagnostic text is a large part of a small chart bundle. No
minifier can shorten it. A developer needs the text in development; a user of a
deployed page does not see it.

## Decision

`bun run check` writes a second copy of the core modules to
`packages/core/dist/production`. The export map serves it under the `production`
condition, before `default`. Vite, webpack, and Rspack set that condition in
production mode. Node, development servers, and test runners do not.

The production text of a coded error is the link to its entry on the errors page
and the values that the full text shows. The build changes text that stands at the
place of the error, or in a constant of the same function. These texts stay
complete:

- text that takes less space than its link;
- registration errors, because they name the function to call, and only a
  production bundle can lose a registration that development had;
- errors without a code, because the errors page has no entry for them;
- advisories, which tell what the pipeline chose;
- spec validation errors (`@ggts-sh/spec`), which agents use to repair a spec;
- text that a helper receives as a parameter, such as the coordinate errors of
  `coord-projector.ts`.

Text that a page shows to its user has no code, so it also stays complete.

Property names that only core uses are short in the production build (`$a`, `$b`).
A minifier cannot shorten them, because it does not know who reads them. The
type checker does. The build keeps a name when one of these is true:

- an exported type shows it;
- another library, the language, or the DOM declares it;
- the core source has it as a string, or a computed key can name it;
- its object goes to `Object.keys`, `JSON.stringify`, or an open record.

The check follows a direct argument, value, or cast. It does not follow an object
through a generic function, so the gallery test is the second check.

The decision is per name. One public use keeps a name in every object that has it.
No list needs maintenance: the build finds the names each time.

Everything else is the same: exports, `code`, `path`, `evidence`, scenes, and
SVG. A server can load the default build while the browser loads the production
build, so the two must stay equal in behavior. The test renders every gallery
example with both builds and compares the model, the SVG, the warning codes, and
the advisories.

## Evidence

Gzip bytes of the benchmark fixtures. "Text" is the production build with short
text only. "Text and names" is the complete production build.

| Bundle               | Default |    Text | Text and names |
| -------------------- | ------: | ------: | -------------: |
| Svelte, lean scatter | 197,167 | 194,165 |        192,857 |
| React, lean scatter  | 170,325 | 167,543 |        166,279 |
| Headless SVG, points |  88,379 |  86,054 |         85,386 |
| Core, full grammar   | 261,618 | 256,487 |        254,276 |

The core unit tests ran once against the production modules. Each failure was a
test that reads a private name or a full text. A type check of the other packages
found no read of a shortened name.

Small apps built with Vite, webpack, and Rspack loaded the production build in
production mode and the default build in development mode.

## Alternatives

- `process.env.NODE_ENV` checks in the source. A page that loads the modules
  without a bundler has no `process`, so each check would throw there.
- Hand-written short texts in the source. They need a second text at about 200
  places, and nothing would keep the two in step.
- Short names for all properties, public ones too. This saves almost three
  times as much, but code that reads a public property would break.
- Short names in `@ggts-sh/svelte` and `@ggts-sh/react`. Measured gain: about 1 KB
  and 0.6 KB gzip in a lean bundle. Each package would need a second published
  copy, and the type checker does not see `.svelte` files.

## Consequences

- The published core package grows by the size of the second copy.
- A bug report from production has a link and values in place of a sentence.
- A debugger shows short names for private properties in a production bundle.
- `bun run check` takes some seconds longer, because the type checker reads core.
- Code must read `code`, not `message`.
- The build fails when a literal code has no entry on the errors page. A code in a
  variable gets the link `#<code>`, as `documentationUrl` does, without this check.
