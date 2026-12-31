/** The core guides state facts about the grammar. These tests run them. */
import { beforeAll, describe, expect, it } from "bun:test";

import { registerAll, runPipeline } from "@ggts-sh/core";
import {
  aes,
  gg,
  KNOWN_GEOMS,
  KNOWN_POSITIONS,
  KNOWN_STATS,
  STYLE_AESTHETIC_GEOMS,
  validate,
} from "@ggts-sh/spec";

import { positionReferenceList } from "../packages/spec/src/position-reference.ts";
import { STAT_REFERENCE } from "../packages/spec/src/stat-reference.ts";
import { codeBlocks } from "./guide-code-contract.ts";
import { guideMarkdown } from "./guide-files.ts";

beforeAll(registerAll);

/** The rows of the table whose first column has this heading. */
function table(markdown: string, heading: string): string[][] {
  const lines = markdown.split("\n");
  const start = lines.findIndex((line) => line.startsWith(`| ${heading} `));
  if (start === -1) throw new Error(`no table with the column ${heading}`);
  const rows = lines.slice(start + 2);
  return rows
    .slice(
      0,
      rows.findIndex((line) => !line.startsWith("|")),
    )
    .map((line) =>
      line
        .slice(1, -1)
        .split("|")
        .map((cell) => cell.trim()),
    );
}

/** The component of a geom, for example `GeomBin2d` for `bin_2d`. */
const geomComponent = (geom: string) =>
  `Geom${geom.replaceAll(/(?:^|_)(\w)/g, (_match, letter: string) => letter.toUpperCase())}`;

/** The text of each piece of code in a table cell. */
const codeIn = (cell: string) => [...cell.matchAll(/`([^`]+)`/g)].map((match) => match[1]!);

describe("Dates", () => {
  const markdown = guideMarkdown("temporal-scales");

  it("each example value in the table gives a time axis", () => {
    const examples = table(markdown, "Value").flatMap((row) => codeIn(row[1]!));
    expect(examples.length).toBeGreaterThan(5);
    for (const example of examples) {
      const when = example === "new Date()" ? new Date() : (JSON.parse(example) as string);
      const model = runPipeline(
        gg([{ when, value: 1 }], aes({ x: "when", y: "value" }))
          .geomPoint()
          .spec(),
        {
          width: 640,
          height: 400,
        },
      );
      expect([example, model.scales.x.type]).toEqual([example, "time"]);
    }
  });

  it("each token in the table formats a tick", () => {
    const tokens = table(markdown, "Token").flatMap((row) => codeIn(row[0]!));
    for (const token of tokens) {
      const spec = gg(
        [
          { when: "2026-01-01T09:30:00Z", value: 1 },
          { when: "2026-06-01T09:30:00Z", value: 2 },
        ],
        aes({ x: "when", y: "value" }),
      )
        .geomPoint()
        .scaleXDatetime({ dateLabels: token })
        .spec();
      const plan = runPipeline(spec, { width: 640, height: 400 }).guidePlans.find(
        (guide) => guide.type === "axis" && guide.aesthetic === "x",
      );
      const label = plan?.type === "axis" ? plan.ticks[0]?.label : undefined;
      expect(label, token).toBeTruthy();
      if (token !== "%%") expect(label, token).not.toContain("%");
    }
  });
});

describe("JSON in the core guides", () => {
  it("each scale fragment is part of a valid spec", () => {
    const fragments = ["temporal-scales", "scales-guides"].flatMap((slug) =>
      codeBlocks(guideMarkdown(slug)).filter((block) => block.language === "json"),
    );
    expect(fragments.length).toBeGreaterThan(0);
    for (const { source } of fragments) {
      const spec = {
        data: { values: [] },
        aes: { x: { field: "x" }, y: { field: "y" } },
        layers: [{ geom: "point" }],
        ...(JSON.parse(source) as object),
      };
      expect(validate(spec)).toMatchObject({ ok: true });
    }
  });
});

describe("Statistics and positions", () => {
  const markdown = guideMarkdown("statistics-positions");

  it("the table of positions has every position", () => {
    const positions = table(markdown, "Position").map((row) => codeIn(row[0]!)[0]);
    expect(positions).toHaveLength(KNOWN_POSITIONS.length);
    expect(new Set(positions)).toEqual(new Set(KNOWN_POSITIONS));
  });

  it("the table has the default layers of each position", () => {
    for (const [name = "", , layers = ""] of table(markdown, "Position")) {
      if (layers === "Most layers") continue;
      const entry = positionReferenceList().find((position) => `\`${position.name}\`` === name);
      expect(new Set(codeIn(layers)), name).toEqual(
        new Set(entry?.defaultForGeoms.map((geom) => geomComponent(geom))),
      );
    }
  });

  it("each stat in the page exists, and a stat without a default layer has a place", () => {
    const named = new Set(
      [...markdown.matchAll(/stat="([a-z0-9_]+)"|`([a-z0-9_]+)`/g)].map(
        (match) => match[1] ?? match[2]!,
      ),
    );
    const manual = KNOWN_STATS.filter((stat) => STAT_REFERENCE[stat].defaultForGeoms.length === 0);
    expect(manual.filter((stat) => !named.has(stat))).toEqual([]);
  });
});

/** The components in the row of a style, in the table of styles. */
function componentsInRow(style: string): Set<string> {
  const row = table(guideMarkdown("scales-guides"), "Style").find(
    ([name]) => name === `\`${style}\``,
  );
  return new Set(codeIn(row?.[1] ?? ""));
}

const except = (names: Iterable<string>, removed: ReadonlySet<string>) =>
  new Set([...names].filter((name) => !removed.has(name)));

describe("Scales and guides", () => {
  it("the table of styles has the layers that accept each style", () => {
    const layers = KNOWN_GEOMS.filter((geom) => geom !== "blank");
    const accepted = (style: keyof typeof STYLE_AESTHETIC_GEOMS) =>
      new Set(
        layers
          .filter((geom) => STYLE_AESTHETIC_GEOMS[style].some((name) => name === geom))
          .map((geom) => geomComponent(geom)),
      );
    const all = new Set(layers.map((geom) => geomComponent(geom)));
    expect(accepted("alpha")).toEqual(all);
    expect(componentsInRow("size")).toEqual(accepted("size"));
    expect(componentsInRow("shape")).toEqual(accepted("shape"));
    expect(except(all, componentsInRow("linewidth"))).toEqual(accepted("linewidth"));
    expect(except(accepted("linewidth"), componentsInRow("linetype"))).toEqual(
      accepted("linetype"),
    );
  });
});

describe("Interactions", () => {
  it("the page has each event callback of the reference", () => {
    const reference = guideMarkdown("interaction-reference");
    const callbacks = [...reference.matchAll(/^### `(on[a-z]+)`$/gm)].map((match) => match[1]!);
    expect(callbacks.length).toBeGreaterThan(5);
    const page = guideMarkdown("interactions");
    expect(callbacks.filter((name) => !page.includes(`\`${name}\``))).toEqual([]);
  });
});
