# @ggts-sh/compose

Framework-free PortableSpec assembly: fold grammar layers, merge plot props,
and produce the same spec the `gg()` builder emits. No DOM.

```sh
bun add @ggts-sh/compose
# npm install @ggts-sh/compose
# pnpm add @ggts-sh/compose
```

Hosts (`@ggts-sh/svelte`, `@ggts-sh/react`) import this package so
children and props assemble through one implementation.

## Quick example

```ts
import { assemblePortableSpec } from "@ggts-sh/compose";

const spec = assemblePortableSpec({
  data: [
    { year: "1835", value: 12 },
    { year: "2026", value: 31 },
  ],
  aes: { x: "year", y: "value" },
  layers: [{ geom: "line" }],
});
```

Use [`@ggts-sh/spec`](https://www.npmjs.com/package/@ggts-sh/spec) to
validate or lint the result, then render with
[`@ggts-sh/core`](https://www.npmjs.com/package/@ggts-sh/core).

Docs: [ggts.sh](https://ggts.sh/) · [Changelog](https://ggts.sh/guide/changelog) ·
Repo: [github.com/ggts-sh/ggts](https://github.com/ggts-sh/ggts)

[MIT](https://github.com/ggts-sh/ggts/blob/main/LICENSE) © Liam O'Dea
