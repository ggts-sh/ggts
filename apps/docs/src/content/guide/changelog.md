# Changelog

Breaking changes and required migration edits, newest first. Latest npm release: {{ggtsVersion}}.
[GitHub releases](https://github.com/ggts-sh/ggts/releases) list all changes.

Upgrade all `@ggts-sh` packages together. For Svelte, replace `@ggts-sh/react` with `@ggts-sh/svelte`.

```install complete
@ggts-sh/react@latest @ggts-sh/core@latest
```

## 1.0.0

{{releaseOfVersion1}}Upgrading from 0.65 requires no source edits unless a React or Svelte chart
relies on unbundled server imports to parse non-ISO dates or format date ticks without a date scale
component; in that case, call `installTemporal()`
([details](/guide/temporal-scales#load-the-date-code)). From an older release, apply each version
below in order.

## 0.65.0

Internal helpers moved off the root entries
([all removed groups](/guide/upgrading#root-entries-export-only-the-public-api)).

```diff fragment
- import { planTemporalAxis, sceneToSVGString } from "@ggts-sh/core";
+ import { sceneToSVGString } from "@ggts-sh/core/headless";
+ import { planTemporalAxis } from "@ggts-sh/core/temporal";

- import { assemblePortableSpec, normalizeInteractionConfig } from "@ggts-sh/react";
+ import { assemblePortableSpec } from "@ggts-sh/compose";
+ import { normalizeInteractionConfig } from "@ggts-sh/core/interaction";

- import { buildSchemaArtifact, parseTemporalColumn } from "@ggts-sh/spec";
+ import schema from "@ggts-sh/spec/schema/v1.json";
+ import { parseTemporalColumn } from "@ggts-sh/spec/temporal-core";
```

```install fragment
@ggts-sh/compose @ggts-sh/spec
```

The `PortableSpec` JSON Schema is v1. The v0 URL aliases v1, so updating `$schema` is optional.

```diff fragment
- "$schema": "https://ggts.sh/schema/v0.json"
+ "$schema": "https://ggts.sh/schema/v1.json"
```

## 0.64.0

`exportSvg()` and `exportPng()` return promises
([details](/guide/upgrading#async-exportsvg-and-exportpng)).

```diff fragment
- const svg = plot.exportSvg({ width: 1200, height: 800 });
+ const svg = await plot.exportSvg({ width: 1200, height: 800 });
```

In lean and headless entries, spec-driven charts require startup registration for facets,
`coordTransform()`, and polar or radial coordinates
([all cases](/guide/upgrading#opt-in-facet-coord-transform-and-polar-registration)).

```diff fragment
- import { GGPlot } from "@ggts-sh/react/lean";
+ import { GGPlot, registerCoordTransform, registerFacets, registerPolar } from "@ggts-sh/react/lean";
+ registerFacets();
+ registerCoordTransform();
+ registerPolar();
```

```diff fragment
  import { renderToSVGString } from "@ggts-sh/core/headless";
+ import { registerCoordTransform, registerFacets, registerPolar } from "@ggts-sh/core/headless/register";
+ registerFacets();
+ registerCoordTransform();
+ registerPolar();
```

In React, charts without a date scale component require `installTemporal()` when they set a date
parser, a non-UTC time zone, or date axis breaks or labels
([all cases](/guide/upgrading#non-date-react-scale-components-stop-installing-temporal-formatting)).

```diff fragment
+ import { installTemporal } from "@ggts-sh/react";
+ installTemporal();
```

Call `installCandidates()` before reading `model.viewport` from `runPipeline()`
([details](/guide/upgrading#rendermodel-viewport-requires-installcandidates)).

```diff fragment
+ import { installCandidates } from "@ggts-sh/core";
+ installCandidates();
```

## All notes for 0.x

{{upgradeNotes}}
