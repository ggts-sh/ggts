# Changelog

Each version that needs an edit, newest first. The latest version on npm is {{ggtsVersion}}. The
[releases on GitHub](https://github.com/ggts-sh/ggts/releases) list all changes.

Update all the packages that you use at the same time. For Svelte, use `@ggts-sh/svelte`:

```install complete
@ggts-sh/react@latest @ggts-sh/core@latest
```

## 1.0.0

From 0.65, the source needs no edit. From an older version, make the edits of each version after it.

- The packages follow [Semantic Versioning](https://semver.org). The range `^1.0.0` takes no version
  that breaks an import, a prop, or a valid spec.
- A chart uses the Escape key only to close a tooltip or to cancel an area selection. In all other
  cases, a dialog around the chart receives the key.

## 0.65.0

Names that only ggts used are gone from the root entries
([all groups of names](/guide/upgrading#root-entries-export-only-the-public-api)).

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

The JSON Schema has version 1. The address of version 0 returns the same schema.

```diff fragment
- "$schema": "https://ggts.sh/schema/v0.json"
+ "$schema": "https://ggts.sh/schema/v1.json"
```

## 0.64.0

`exportSvg()` returns a promise.

```diff fragment
- const svg = plot.exportSvg({ width: 1200, height: 800 });
+ const svg = await plot.exportSvg({ width: 1200, height: 800 });
```

A chart from a spec with facets or polar coordinates needs a call at startup in the lean and headless
entries ([all calls](/guide/upgrading#opt-in-facet-coord-transform-and-polar-registration)).

```diff fragment
- import { GGPlot } from "@ggts-sh/react/lean";
+ import { GGPlot, registerFacets, registerPolar } from "@ggts-sh/react/lean";
+ registerFacets();
+ registerPolar();
```

In React, a chart with a date parser or a time zone, and without a date scale component, needs
`installTemporal()`
([all cases](/guide/upgrading#non-date-react-scale-components-stop-installing-temporal-formatting)).

```diff fragment
+ import { installTemporal } from "@ggts-sh/react";
+ installTemporal();
```

## All notes for 0.x

{{upgradeNotes}}
