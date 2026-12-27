/**
 * Programmatic surface of @ggts-sh/cli (`src/index.ts`).
 *
 * Bin smoke tests only spawn `bin/ggts.js`, which imports
 * `@ggts-sh/core` directly — so they never load this package's entry and
 * never appear under the Codecov `packages-cli` component. Importing the
 * re-export here is what puts `packages/cli/src/**` into unit lcov.
 */
import { describe, expect, it } from "bun:test";
import type { CLIIO } from "../src/index.ts";
import { runCLI, runCommand } from "../src/index.ts";

const SPEC = {
  data: {
    values: [
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ],
  },
  aes: { x: { field: "x" }, y: { field: "y" } },
  layers: [{ geom: "point" }],
};

function makeIO(stdin = ""): { io: CLIIO; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      readStdin: () => Promise.resolve(stdin),
      readFile: (path) => {
        throw new Error(`ENOENT: ${path}`);
      },
      writeOut: (text) => {
        out.push(text);
      },
      writeErr: (line) => {
        err.push(line);
      },
    },
  };
}

describe("@ggts-sh/cli surface (src/index.ts)", () => {
  it("preserves prototype IO methods and their receiver when checking", async () => {
    class IO implements CLIIO {
      out: string[] = [];
      err: string[] = [];
      readStdin() {
        return Promise.resolve(JSON.stringify(SPEC));
      }
      readFile() {
        return JSON.stringify(SPEC);
      }
      writeOut(text: string) {
        this.out.push(text);
      }
      writeErr(line: string) {
        this.err.push(line);
      }
    }
    const render = new IO();
    const check = new IO();
    expect(await runCommand(["render", "--max-marks", "1"], render)).toBe(1);
    expect(await runCommand(["check", "--max-marks", "1"], check)).toBe(1);
    expect(check.err).toEqual(render.err);
    expect(check.err.join("\n")).toContain("max-marks-exceeded");
    expect(check.out).toEqual([]);
  });

  it("check runs render validation and diagnostics without writing SVG", async () => {
    for (const [input, flags, expected] of [
      [JSON.stringify(SPEC), [], 0],
      [JSON.stringify(SPEC), ["--id-prefix", "chart-a"], 0],
      [JSON.stringify(SPEC), ["--max-marks", "1"], 1],
      ["{", [], 2],
      [JSON.stringify({ layers: [] }), [], 3],
    ] as const) {
      const render = makeIO(input);
      const check = makeIO(input);
      expect(await runCommand(["render", ...flags], render.io)).toBe(expected);
      expect(await runCommand(["check", ...flags], check.io)).toBe(expected);
      expect(check.out).toEqual([]);
      expect(check.err).toEqual(render.err);
      if (expected === 0) expect(render.out.join("")).toStartWith("<svg ");
      if (flags.includes("--id-prefix")) {
        expect(render.out.join("")).toContain('id="chart-a-gg-clip-0"');
        expect(render.out.join("")).toContain('clip-path="url(#chart-a-gg-clip-0)"');
      }
    }
  });

  it("renders portable annotation rule labels and halos", async () => {
    const spec = {
      ...SPEC,
      layers: [
        { geom: "point" },
        { geom: "rule", params: { yintercept: 3, label: "Rule label" } },
        { geom: "hline", params: { yintercept: 2, label: "Horizontal label", halo: "#f8fafc" } },
        { geom: "vline", params: { xintercept: 2, label: "Vertical label" } },
      ],
    };
    const { io, out } = makeIO(JSON.stringify(spec));
    expect(await runCommand(["render"], io)).toBe(0);
    const svg = out.join("");
    expect(svg).toContain("Rule label");
    expect(svg).toContain("Horizontal label");
    expect(svg).toContain("Vertical label");
    expect(svg).toContain('stroke="#f8fafc"');
    expect(svg).toContain('paint-order="stroke"');
  });

  it("requires a subcommand and exposes command-specific help and version", async () => {
    const missing = makeIO();
    expect(await runCommand([], missing.io)).toBe(2);
    const help = makeIO();
    expect(await runCommand(["check", "--help"], help.io)).toBe(0);
    expect(help.err.join("\n")).toContain("ggts check");
    const version = makeIO();
    expect(await runCommand(["--version"], version.io, { version: "1.2.3" })).toBe(0);
    expect(version.out).toEqual(["1.2.3\n"]);
  });
  it("re-exports runCLI that renders a point chart to SVG", async () => {
    expect(typeof runCLI).toBe("function");
    const { io, out } = makeIO(JSON.stringify(SPEC));
    const code = await runCLI([], io);
    expect(code).toBe(0);
    expect(out.join("")).toStartWith("<svg ");
    expect(out.join("").trimEnd()).toEndWith("</svg>");
  });

  it("re-exports runCLI that honors the version option", async () => {
    const { io, out, err } = makeIO();
    const code = await runCLI(["--version"], io, { version: "0.0.0-test" });
    expect(code).toBe(0);
    expect(out).toEqual(["0.0.0-test\n"]);
    expect(err).toEqual([]);
  });

  it("emits percent-labels-out-of-range when labels are % on count-scale data", async () => {
    // Counts (40, 80) with ".0%" would print 4000%/8000% — CLI must disclose.
    const percentSpec = {
      data: {
        values: [
          { x: "a", y: 40 },
          { x: "b", y: 80 },
        ],
      },
      aes: { x: { field: "x" }, y: { field: "y" } },
      layers: [{ geom: "col" }],
      scales: { y: { labels: ".0%" } },
    };
    const { io, err } = makeIO(JSON.stringify(percentSpec));
    const code = await runCLI([], io);
    expect(code).toBe(0);
    const advisories = err
      .map((line) => {
        try {
          return JSON.parse(line) as { kind?: string; code?: string };
        } catch {
          return null;
        }
      })
      .filter((row) => row !== null && row.kind === "advisory");
    expect(advisories.some((row) => row!.code === "percent-labels-out-of-range")).toBe(true);
  });

  it("emits missing-chart-title on stderr when ggts check runs on a subtitle-only spec", async () => {
    const repro = {
      width: 960,
      height: 480,
      layers: [{ geom: "line", aes: { x: { field: "year" }, y: { field: "n" } } }],
      scales: { x: { type: "linear" }, y: { type: "linear" } },
      labs: { subtitle: "Normas restrictivas publicadas por año", x: "Año", y: "Normas" },
      data: { columns: { year: [2019, 2020, 2021, 2022], n: [12, 9, 14, 7] } },
    };
    const { io, out, err } = makeIO(JSON.stringify(repro));
    const code = await runCommand(["check"], io);
    expect(code).toBe(0);
    expect(out).toEqual([]);
    const advisories = err.map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(
      advisories.some(
        (row) =>
          row["kind"] === "advisory" &&
          row["source"] === "spec-lint" &&
          row["code"] === "missing-chart-title" &&
          row["path"] === "/labs",
      ),
    ).toBe(true);
  });

  it("emits unicode-shape-in-legend-label and unmerged-parallel-guides on ggts check", async () => {
    const spec = {
      data: {
        values: [
          { x: 1, y: 2, cohort: "● Control" },
          { x: 2, y: 4, cohort: "▲ Treatment" },
        ],
      },
      aes: {
        x: { field: "x" },
        y: { field: "y" },
        color: { field: "cohort" },
        shape: { field: "cohort" },
      },
      layers: [{ geom: "point" }],
      guides: {
        color: { type: "legend", position: "bottom", title: "Cohort" },
        shape: { type: "legend", position: "right", title: "Cohort" },
      },
      labs: { title: "Legend lint", x: "X", y: "Y" },
    };
    const { io, out, err } = makeIO(JSON.stringify(spec));
    const code = await runCommand(["check"], io);
    expect(code).toBe(0);
    expect(out).toEqual([]);
    const advisories = err.map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(
      advisories.some(
        (row) =>
          row["kind"] === "advisory" &&
          row["source"] === "spec-lint" &&
          row["code"] === "unicode-shape-in-legend-label",
      ),
    ).toBe(true);
    expect(
      advisories.some(
        (row) =>
          row["kind"] === "advisory" &&
          row["source"] === "spec-lint" &&
          row["code"] === "unmerged-parallel-guides" &&
          typeof row["message"] === "string" &&
          row["message"].includes("position"),
      ),
    ).toBe(true);
  });
});
