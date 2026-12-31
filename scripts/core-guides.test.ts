/** The core guides state facts about the grammar. These tests run them. */
import { beforeAll, describe, expect, it } from "bun:test";

import { registerAll, runPipeline } from "@ggts-sh/core";
import { aes, gg, KNOWN_POSITIONS, KNOWN_STATS, validate } from "@ggts-sh/spec";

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

  it("a position without a default layer is a position that no layer uses by default", () => {
    const unused = table(markdown, "Position")
      .filter((row) => row[2] === "")
      .map((row) => codeIn(row[0]!)[0]!);
    const expected = positionReferenceList()
      .filter((entry) => entry.defaultForGeoms.length === 0)
      .map((entry) => entry.name);
    expect(new Set(unused)).toEqual(new Set(expected));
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

describe("Interactions", () => {
  it("the page has each event callback of the reference", () => {
    const reference = guideMarkdown("interaction-reference");
    const callbacks = [...reference.matchAll(/^### `(on[a-z]+)`$/gm)].map((match) => match[1]!);
    expect(callbacks.length).toBeGreaterThan(5);
    const page = guideMarkdown("interactions");
    expect(callbacks.filter((name) => !page.includes(`\`${name}\``))).toEqual([]);
  });
});
