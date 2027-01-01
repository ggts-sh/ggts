/**
 * Catalog-driven guide sections: each built page must cover its source
 * catalog (diagnostics, production support matrix, interactions) — zero manual upkeep, the pages
 * cannot drift from the catalogs they document.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { ADVISORY_CATALOG, CLI_DIAGNOSTIC_CATALOG } from "../packages/core/src/diagnostics.ts";
import { PIPELINE_WARNING_CATALOG } from "../packages/core/src/diagnostics-warning-catalog.ts";
import cliPackage from "../packages/cli/package.json";
import { COMPOSITION_DIAGNOSTIC_CATALOG } from "../packages/compose/src/composition-diagnostics.ts";
import { DEPRECATION_DIAGNOSTIC_CATALOG } from "../packages/svelte/src/lib/diagnostics/deprecation.ts";
import { ERROR_CATALOG } from "../packages/spec/src/error-catalog.ts";
import { LINT_CATALOG } from "../packages/spec/src/lint-catalog.ts";
import { PIPELINE_ERROR_CATALOG } from "../packages/spec/src/pipeline-error-catalog.ts";
import { INTERACTION_DIAGNOSTIC_CATALOG } from "../packages/svelte/src/lib/interaction/interaction.ts";
import { INTERACTION_REFERENCE_INDEX } from "../apps/docs/src/lib/catalog/interaction-index.ts";
import { guideMarkdown } from "./guide-files.ts";
import { renderMarkdown } from "./guide-markdown.ts";
import { insertValues } from "./guide-pages.ts";

const INTERACTION_REFERENCE_MD = guideMarkdown("interaction-reference");
const PRODUCTION_MD = guideMarkdown("production");
const UPGRADING_MD = guideMarkdown("upgrading");

/** The codes in the headings of a part of the Diagnostics page. */
const codesIn = (markdown: string) =>
  [...markdown.matchAll(/^### `([^`]+)`/gm)].map((match) => match[1]!);

describe("values in a guide", () => {
  it("inserts a repository value and rejects an unknown name", () => {
    expect(insertValues("ggts {{ggtsVersion}}.", "page")).toBe(`ggts ${cliPackage.version}.`);
    expect(() => insertValues("{{noSuchValue}}", "page")).toThrow(
      "page: no value for {{noSuchValue}}",
    );
  });
});

describe("guide sections cover their catalogs", () => {
  const diagnostics = guideMarkdown("errors");
  const [, errors = "", warningsAndHints = ""] = diagnostics.split(
    /^## (?:Errors|Warnings and hints) .*$/m,
  );

  it("the Diagnostics page puts each code that stops a render under Errors", () => {
    expect(codesIn(errors)).toEqual(
      [
        ...new Set([
          ...Object.keys(ERROR_CATALOG),
          ...Object.keys(PIPELINE_ERROR_CATALOG),
          ...Object.keys(CLI_DIAGNOSTIC_CATALOG),
        ]),
      ].toSorted((left, right) => left.localeCompare(right)),
    );
  });

  it("the Diagnostics page puts each other code under Warnings and hints", () => {
    expect(codesIn(warningsAndHints)).toEqual(
      [
        ...Object.keys(PIPELINE_WARNING_CATALOG),
        ...Object.keys(INTERACTION_DIAGNOSTIC_CATALOG),
        ...Object.keys(COMPOSITION_DIAGNOSTIC_CATALOG),
        ...Object.keys(DEPRECATION_DIAGNOSTIC_CATALOG),
        ...Object.keys(ADVISORY_CATALOG),
        ...Object.keys(LINT_CATALOG),
      ].toSorted((left, right) => left.localeCompare(right)),
    );
  });

  it("the Diagnostics page has an id for each address that a build or the page gave", () => {
    const html = renderMarkdown(diagnostics);
    const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]!));
    const codes = [
      ...Object.keys(ERROR_CATALOG),
      ...Object.keys(PIPELINE_ERROR_CATALOG),
      ...Object.keys(CLI_DIAGNOSTIC_CATALOG),
      ...Object.keys(PIPELINE_WARNING_CATALOG),
      ...Object.keys(ADVISORY_CATALOG),
    ];
    // The page named these ids as stable before one entry covered all sources of a code.
    const old = [
      ...`guide-aesthetic-incompatible unknown-field all-null-column unknown-stat-column
        channel-type-mismatch computed-y-mapped bin-center-and-boundary rule-form-ambiguous
        rule-form-missing rule-both-axes ribbon-orientation-ambiguous facet-form-ambiguous
        facet-form-missing scale-type-transform-conflict coord-fixed-free-scales
        color-manual-domain-range unsupported-geom-aesthetic manual-fun-required`
        .split(/\s+/)
        .map((code) => `${code}-pipeline`),
      "scale-transform-domain-warning",
      "style-palette-exhausted-warning",
      "stat-channel-unsupported-warning",
      "palette-exhausted-warning",
      "max-marks-exceeded-cli",
      "interaction-tool-unavailable",
      // The sections of the old page, and the headings of the old Advisories page.
      ...`validation-errors-ggts-sh-spec render-time-errors-ggts-sh-core render-warnings
        interaction-diagnostics-ggts-sh-svelte cli-diagnostics-ggts quickstart-troubleshooting
        spec-lint-advisories-ggts-sh-spec-lintspec pipeline-heuristic-advisories-ggts-sh-core
        node-link-layout-needs-data line-over-nominal-x-needs-data-or-profile
        many-discrete-colors-needs-data stacked-area-negative-needs-data
        discrete-discrete-scatter-needs-data-or-profile transform-domain-data-needs-data
        fractional-calendar-years-needs-data area-over-period-totals-needs-data
        line-over-period-totals-needs-data missing-chart-title-needs-spec
        missing-axis-title-needs-spec ordinal-color-times-alpha-needs-data
        manual-palette-too-large-needs-spec bar-end-label-offset-needs-spec
        sparse-temporal-prefix-needs-data suppressed-mapped-guide-needs-spec
        unicode-shape-in-legend-label-needs-spec unmerged-parallel-guides-needs-spec`.split(/\s+/),
    ];
    expect([...codes, ...old].filter((id) => !ids.has(id))).toEqual([]);
  });

  it("the Diagnostics page has no note for the developers of ggts and no quote", () => {
    // The old ids are in the address of a heading, not in its text.
    expect(diagnostics.replaceAll(/ \{#.*\}$/gm, "")).not.toMatch(
      /hadley|ggsvelte|spec-lint|heuristic|failure policy|registry|#\d{3}|\bMAX_/i,
    );
  });

  it("documents the machine-checked packed-consumer support contract", () => {
    type SupportMatrix = {
      node: { range: string };
      svelte: { range: string; current: string };
      packageManagers: { npm: string; pnpm: string; bun: string };
      browsers: { playwright: string };
    };
    const supportMatrix = JSON.parse(
      readFileSync(join(import.meta.dir, "..", "support-matrix.json"), "utf8"),
    ) as SupportMatrix;
    const row = (platform: string) =>
      PRODUCTION_MD.split("\n").find((line) => line.startsWith(`| ${platform} `));
    expect(row("Node.js")).toContain(`\`${supportMatrix.node.range}\``);
    expect(row("Svelte")).toContain(`\`${supportMatrix.svelte.range}\``);
    expect(row("Svelte")).toContain(supportMatrix.svelte.current);
    expect(row("Package managers")).toContain(`npm ${supportMatrix.packageManagers.npm}`);
    expect(row("Package managers")).toContain(`pnpm ${supportMatrix.packageManagers.pnpm}`);
    expect(row("Package managers")).toContain(`Bun ${supportMatrix.packageManagers.bun}`);
    expect(PRODUCTION_MD).toContain(`Playwright ${supportMatrix.browsers.playwright}`);
    expect(PRODUCTION_MD).toContain("support-matrix.json");
  });

  it("publishes a dedicated interaction capability and event reference", () => {
    for (const term of [
      "inspect",
      "point selection",
      "interval selection",
      "zoom",
      "legendfocus",
      "tool",
      "oninspect",
      "onselect",
      "onzoom",
      "onlegendfocus",
      "oninteraction",
      "ondiagnostic",
    ]) {
      expect(INTERACTION_REFERENCE_MD.toLowerCase()).toContain(term);
    }
    expect(INTERACTION_REFERENCE_MD).toContain("INTERACTION_TOOL_UNAVAILABLE");
    expect(INTERACTION_REFERENCE_MD).toContain("chart-local");
    expect(INTERACTION_REFERENCE_MD).toContain("PlotInteractionController");
    expect(INTERACTION_REFERENCE_MD).toContain("required");
    expect(INTERACTION_REFERENCE_MD).toContain("feedback");
    expect(INTERACTION_REFERENCE_MD).toContain("Do not mutate the controller inside");
    const html = renderMarkdown(INTERACTION_REFERENCE_MD);
    for (const diagnostic of Object.values(INTERACTION_DIAGNOSTIC_CATALOG)) {
      const fragment = diagnostic.docUrl.split("#")[1];
      expect(diagnostic.docUrl).toContain("/guide/interaction-reference#");
      expect(html).toContain(`id="${fragment}"`);
    }
  });

  it("exposes an exact searchable interaction index", () => {
    expect(INTERACTION_REFERENCE_INDEX.map((entry) => entry.id)).toEqual([
      "static-default",
      "inspect",
      "point-selection",
      "interval-selection",
      "zoom",
      "legend-focus",
      "legend-filter",
      "controlled-tool",
      "shared-controller",
      "identity",
      "events",
      "diagnostics",
      "accessibility",
    ]);
    for (const entry of INTERACTION_REFERENCE_INDEX) {
      expect(entry.summary.length).toBeGreaterThan(20);
      expect(entry.href).toStartWith("/guide/interaction-reference#");
    }
  });

  it("provides a rolling upgrading guide with a stable per-transition anchor", () => {
    // One section per release transition; changesets link these anchors, so
    // heading ids must come from the same renderer the docs site uses.
    expect(UPGRADING_MD).toContain("## 0.1 to 0.2");
    expect(renderMarkdown(UPGRADING_MD)).toContain('id="0-1-to-0-2"');
  });

  it("keeps mapped style migration guidance on the release that owns it", () => {
    const styleMigration = UPGRADING_MD.indexOf(
      "### Map style semantics instead of precomputing outputs",
    );
    expect(UPGRADING_MD).toContain("## 0.7 to 0.8");
    expect(renderMarkdown(UPGRADING_MD)).toContain('id="0-7-to-0-8"');
    expect(styleMigration).toBeGreaterThan(UPGRADING_MD.indexOf("## 0.7 to 0.8"));
    expect(styleMigration).toBeLessThan(UPGRADING_MD.indexOf("## 0.6 to 0.7"));
    expect(UPGRADING_MD).toContain("Before 0.8, applications commonly precomputed a point radius");
  });

  it("keeps generic color/fill migration guidance on the release that owns it", () => {
    const colorMigration = UPGRADING_MD.indexOf("### Choose explicit color/fill families");
    expect(UPGRADING_MD).toContain("## 0.6 to 0.7");
    expect(renderMarkdown(UPGRADING_MD)).toContain('id="0-6-to-0-7"');
    expect(colorMigration).toBeGreaterThan(UPGRADING_MD.indexOf("## 0.6 to 0.7"));
    expect(colorMigration).toBeLessThan(UPGRADING_MD.indexOf("## 0.5 to 0.6"));
    expect(UPGRADING_MD).toContain("Before 0.7, an explicit continuous color domain");
  });

  it("keeps palette-purge migration guidance on the release that owns it", () => {
    // 0.29 dropped Tableau 10 / season / stone; 0.28 dropped spreadsheet +
    // Accent/Paired/gdocs multi-hue. H3 anchors stay stable for changesets;
    // version ownership must not slide the wrong transition.
    const tableauPurge = UPGRADING_MD.indexOf(
      "### Removed Tableau 10, Summer, Winter, and stone schemes",
    );
    const accentPurge = UPGRADING_MD.indexOf(
      "### Removed Accent, Paired, Grey, Google Docs, and Tableau multi-hue schemes",
    );
    const spreadsheetPurge = UPGRADING_MD.indexOf(
      "### Removed spreadsheet, Highcharts, and extra Stata schemes and themes",
    );
    expect(UPGRADING_MD).toContain("## 0.28 to 0.29");
    expect(UPGRADING_MD).toContain("## 0.27 to 0.28");
    expect(renderMarkdown(UPGRADING_MD)).toContain('id="0-28-to-0-29"');
    expect(renderMarkdown(UPGRADING_MD)).toContain('id="0-27-to-0-28"');
    expect(tableauPurge).toBeGreaterThan(UPGRADING_MD.indexOf("## 0.28 to 0.29"));
    expect(tableauPurge).toBeLessThan(UPGRADING_MD.indexOf("## 0.27 to 0.28"));
    expect(spreadsheetPurge).toBeGreaterThan(UPGRADING_MD.indexOf("## 0.27 to 0.28"));
    expect(accentPurge).toBeGreaterThan(spreadsheetPurge);
    expect(accentPurge).toBeLessThan(UPGRADING_MD.indexOf("## 0.26 to 0.27"));
  });

  it("states the 0.1→0.2 upgrade contract: additive, controller optional", () => {
    expect(UPGRADING_MD).toContain("No source changes are required");
    // Controller adoption is optional — both APIs remain supported.
    expect(UPGRADING_MD).toContain("createPlotInteraction");
    expect(UPGRADING_MD).toContain("optional");
    // Deprecated aliases predate 0.2; guidance stays on this page.
    expect(UPGRADING_MD).toContain("`BrushSelection` → `IntervalSelection`");
    expect(UPGRADING_MD).toContain("`TooltipContext` → `PlotInspectionChange`");
    expect(UPGRADING_MD).toContain("`ZoomDomains` → `ReadonlyZoomDomains`");
    expect(UPGRADING_MD).toContain("deprecated since 0.1.0");
    expect(UPGRADING_MD).toContain("# Upgrade guide");
    expect(UPGRADING_MD).not.toContain("migrating-pre-0-1");
  });
});
