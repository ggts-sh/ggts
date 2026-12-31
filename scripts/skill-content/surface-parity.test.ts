/**
 * Surface-parity contracts for @ggts-sh/skill.
 *
 * Inventory tests guard top-level enum names (geoms, stats, positions, themes,
 * schemes), which previously let new ThemeSpec roles, appearance-edition
 * default changes, geom params (halo, rule labels, checkOverlap), position
 * parameters, and cross-file summaries drift silently. These tests hold the
 * skill prose to the live schema and generated param catalogs.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { CURRENT_EDITION, KNOWN_POSITIONS, THEME_NAMES } from "@ggts-sh/spec";
import { GEOM_PARAM_KEYS } from "@ggts-sh/spec/internal";
import { ROOT, SKILL_DIR } from "./test-helpers.ts";

interface SchemaDefs {
  readonly $defs: Readonly<
    Record<
      string,
      {
        readonly properties?: Readonly<Record<string, unknown>>;
      }
    >
  >;
}

const schema = JSON.parse(
  readFileSync(join(ROOT, "packages", "spec", "schema", "v0.json"), "utf8"),
) as SchemaDefs;

const readSkill = (rel: string): string => readFileSync(join(SKILL_DIR, rel), "utf8");

function schemaPropertyKeys(defName: string): string[] {
  const def = schema.$defs[defName];
  if (def?.properties === undefined) {
    throw new Error(`Missing $defs.${defName}.properties in packages/spec/schema/v0.json`);
  }
  return Object.keys(def.properties);
}

function tableRowFor(markdown: string, cellName: string): string {
  const row = markdown
    .split("\n")
    .find((line) => line.startsWith("|") && line.includes(`\`${cellName}\``));
  if (row === undefined) {
    throw new Error(`Missing markdown table row for \`${cellName}\``);
  }
  return row;
}

describe("theme roles, editions, and counts stay in sync with schema", () => {
  const skill = readSkill("SKILL.md");
  const themes = readSkill("references/themes.md");
  const composition = readSkill("references/composition-surfaces.md");
  const productThemeCount = THEME_NAMES.filter((name) => name !== "test").length;

  it("SKILL.md and references/themes.md state CURRENT_EDITION", () => {
    expect(skill).toContain(`appearance edition, currently ${CURRENT_EDITION}`);
    expect(themes).toContain(`edition: ${CURRENT_EDITION}`);
  });

  it("references/themes.md documents every ThemeSpec override key", () => {
    const roleKeys = schemaPropertyKeys("ThemeSpec").filter((key) => key !== "name");
    expect(roleKeys.length).toBeGreaterThan(20);
    const missing = roleKeys.filter((key) => !themes.includes(`\`${key}\``));
    expect(missing).toEqual([]);
  });

  it("references/themes.md distinguishes web-native default from hrbr", () => {
    expect(CURRENT_EDITION).toBeGreaterThanOrEqual(3);
    expect(themes).not.toMatch(/hrbr\s*\|\s*same token map as default/i);
    expect(themes).toMatch(/\|\s*default\s*\|[^\n]*web-native/i);
    expect(themes).toMatch(/\|\s*hrbr\s*\|[^\n]*print-parity/i);
  });

  it("references/composition-surfaces.md states the live product theme count", () => {
    const match = composition.match(/Full product roster \((\d+) names\)/);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBe(productThemeCount);
  });
});

describe("geom params, repel rules, and annotation rules stay in sync", () => {
  const geoms = readSkill("references/geoms-and-stats.md");
  const grammar = readSkill("references/grammar.md");

  it("references/grammar.md names every KNOWN_POSITIONS entry in its position rule", () => {
    const section = grammar.match(/\*\*Positions are scoped per geom\*\*[\s\S]*?\n\n/)?.[0];
    expect(section).toBeDefined();
    const missing = KNOWN_POSITIONS.filter((name) => !section!.includes(name));
    expect(missing).toEqual([]);
  });

  it("references/geoms-and-stats.md documents every PositionParams key", () => {
    const posSection = geoms.match(/## Position inventory[\s\S]*?(?=\n## )/)?.[0];
    expect(posSection).toBeDefined();
    const missing = schemaPropertyKeys("PositionParams").filter(
      (key) => !new RegExp(`\\b${key}\\b`).test(posSection!),
    );
    expect(missing).toEqual([]);
  });

  it("references/geoms-and-stats.md documents halo and overlap params on text/label/sf_text rows", () => {
    for (const geom of ["text", "label", "sf_text"] as const) {
      const row = tableRowFor(geoms, geom);
      const expectedKeys = GEOM_PARAM_KEYS[geom].filter(
        (key) => key.startsWith("halo") || key === "checkOverlap",
      );
      expect(expectedKeys.length).toBeGreaterThan(0);
      const missing = expectedKeys.filter((key) => !new RegExp(`\\b${key}\\b`).test(row));
      expect({ geom, missing }).toEqual({ geom, missing: [] });
    }
  });

  it("references/geoms-and-stats.md documents annotation label params on rule/hline/vline rows", () => {
    for (const geom of ["rule", "hline", "vline"] as const) {
      const row = tableRowFor(geoms, geom);
      const expectedKeys = GEOM_PARAM_KEYS[geom].filter(
        (key) => key === "halo" || key.startsWith("label"),
      );
      expect(expectedKeys).toEqual(["label", "labelAlign", "labelOffset", "halo"]);
      const missing = expectedKeys.filter((key) => !new RegExp(`\\b${key}\\b`).test(row));
      expect({ geom, missing }).toEqual({ geom, missing: [] });
    }
    expect(geoms).toMatch(/`halo`:\s*`boolean \| string`/);
  });

  it("references/geoms-and-stats.md documents the repel right-edge gutter precondition", () => {
    const posSection = geoms.match(/## Position inventory[\s\S]*?(?=\n## )/)?.[0];
    expect(posSection).toBeDefined();
    expect(posSection!).toMatch(/anchor.*start/i);
    expect(posSection!).toMatch(/dx\s*>\s*0/);
  });
});

describe("cross-file interaction and export surfaces stay aligned", () => {
  const skill = readSkill("SKILL.md");
  const interactions = readSkill("references/interactions.md");
  const react = readSkill("references/react.md");
  const svelte = readSkill("references/svelte.md");

  it("GuideColorsteps focus/filter appears in SKILL.md, interactions.md, react.md, and svelte.md", () => {
    for (const [name, content] of [
      ["SKILL.md", skill],
      ["references/interactions.md", interactions],
      ["references/react.md", react],
      ["references/svelte.md", svelte],
    ] as const) {
      expect({ name, hasGuideColorsteps: content.includes("GuideColorsteps") }).toEqual({
        name,
        hasGuideColorsteps: true,
      });
    }
  });

  it("exportSvg() and exportPng() appear in interactions.md, react.md, and svelte.md", () => {
    for (const [name, content] of [
      ["references/interactions.md", interactions],
      ["references/react.md", react],
      ["references/svelte.md", svelte],
    ] as const) {
      expect({
        name,
        hasSvg: content.includes("exportSvg"),
        hasPng: content.includes("exportPng"),
      }).toEqual({ name, hasSvg: true, hasPng: true });
    }
  });

  it("SKILL.md documents crosshair overrides, tooltip-free inspect, and violin/boxplot CLI scope", () => {
    expect(skill).toContain("crosshair=");
    expect(skill).toContain("tooltip={false}");
    expect(skill).not.toMatch(/bar\/col axis-guide collectors only/i);
    expect(skill).toMatch(/violin\/boxplot/i);
  });
});
