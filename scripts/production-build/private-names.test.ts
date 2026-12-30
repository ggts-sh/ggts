/**
 * Which property names the production build may shorten. A wrong answer breaks a
 * chart only in production, so each rule that keeps a name has its own case.
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { applyEdits, parseModule } from "./ast";
import { findPrivateNames, renameEdits, shortNames } from "./private-names";

const FILES: Record<string, string> = {
  "tsconfig.json": JSON.stringify({
    compilerOptions: { strict: true, target: "ES2023", module: "ESNext", types: [] },
    include: ["src"],
  }),
  // What `tsrs -b` would emit for src/index.ts.
  "dist/index.d.ts": `import type { Scene } from "./scene.js";
export declare function draw(input: { rowCount: number }): Scene;
`,
  "dist/scene.d.ts": `export interface Scene { readonly visibleMarks: number }
export interface Unused { readonly neverExported: number }
`,
  "src/scene.ts": `export interface Scene { readonly visibleMarks: number }
export interface Unused { readonly neverExported: number }
`,
  "src/index.ts": `import type { Scene, Unused } from "./scene.js";
interface Frame { frameRows: number; frameWidth: number; xTotal: number; yTotal: number }
interface Table { tableCells: number; tableNames: string }
interface Report { reportCode: string; reportParts: { partLabel: string } }
interface Panel { panelLeft: number }
interface Label { labelText: string }
interface Tick { tickValue: string }
interface Theme { themeInk: string }
function attributes(values: Record<string, string>): string { return Object.values(values).join(); }
class Cursor { cursorStep = 1; advanceCursor(): number { return this.cursorStep; } }
export function draw(input: { rowCount: number }): Scene {
  const frame: Frame = { frameRows: input.rowCount, frameWidth: 2, xTotal: 1, yTotal: 1 };
  const table: Table = { tableCells: 1, tableNames: "a" };
  const report: Report = { reportCode: "c", reportParts: { partLabel: "p" } };
  const unused: Unused = { neverExported: 1 };
  const axis = (input.rowCount > 1 ? "x" : "y") as "x" | "y";
  const total = frame[\`\${axis}Total\`];
  const text = Object.keys(table).join() + JSON.stringify(report);
  const width = "frameWidth" in frame ? frame.frameWidth : 0;
  const panel: Readonly<Panel> = { panelLeft: 1 };
  const label = { labelText: "l" };
  const tick: Tick = { tickValue: "t" };
  const theme: Theme = { themeInk: "i" };
  const open: Record<string, string> = tick as Tick & Record<string, string>;
  const more = Object.keys(panel).join() + attributes(label) + attributes(open)
    + attributes(theme as unknown as Record<string, string>);
  const size = more.length + new Map([[1, 1]]).size + new Cursor().advanceCursor() + unused.neverExported;
  return { visibleMarks: frame.frameRows + total + width + text.length + size };
}
`,
};

let dir = "";
let names: ReadonlySet<string> = new Set();
beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "private-names-"));
  for (const [file, text] of Object.entries(FILES)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  names = findPrivateNames(dir, [path.join(dir, "dist/index.d.ts")]);
}, 30_000);
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("findPrivateNames", () => {
  it("finds the properties and methods that no exported type shows", () => {
    expect([...names].toSorted()).toEqual([
      "advanceCursor",
      "cursorStep",
      "frameRows",
      "neverExported",
    ]);
  });

  it.each([
    ["an exported type shows it", ["rowCount", "visibleMarks"]],
    ["a computed key can name it", ["xTotal", "yTotal"]],
    ["the source has it as a string", ["frameWidth"]],
    ["the keys of its object are listed", ["tableCells", "tableNames"]],
    ["its object becomes JSON", ["reportCode", "reportParts", "partLabel"]],
    ["the keys of a read-only view are listed", ["panelLeft"]],
    ["its object goes to an open record", ["labelText", "tickValue"]],
    ["its object is cast to an open record", ["themeInk"]],
    ["the language or the DOM defines it", ["size", "length", "stringify"]],
  ])("keeps a name when %s", (_reason, kept) => {
    expect(kept.filter((name) => names.has(name))).toEqual([]);
  });
});

describe("shortNames", () => {
  it("gives the shortest names to the most used properties and avoids used names", () => {
    const uses = new Map([
      ["seldom", 1],
      ["frequent", 9],
    ]);
    expect([...shortNames(uses, new Set(["$a"]))]).toEqual([
      ["frequent", "$b"],
      ["seldom", "$c"],
    ]);
  });
});

function rename(source: string): string {
  const { program } = parseModule("sample.js", source);
  return applyEdits("sample.js", source, renameEdits(program, new Map([["frameRows", "$a"]])));
}

describe("renameEdits", () => {
  it.each([
    ["f.frameRows + f?.frameRows", "f.$a + f?.$a"],
    ["({ frameRows: 1 })", "({ $a: 1 })"],
    ["({ frameRows })", "({ $a: frameRows })"],
    ["const { frameRows } = f", "const { $a: frameRows } = f"],
    ["const { frameRows = 1 } = f", "const { $a: frameRows = 1 } = f"],
    ["const { frameRows: rows } = f", "const { $a: rows } = f"],
    ["class C { frameRows = 1; }", "class C { $a = 1; }"],
    ["class C { get frameRows() { return 1; } }", "class C { get $a() { return 1; } }"],
  ])("renames %s", (source, expected) => {
    expect(rename(source)).toBe(expected);
  });

  it("does not rename variables, private fields, or computed keys", () => {
    for (const source of [
      "const frameRows = g(frameRows)",
      "class C { #frameRows = 1; }",
      "f[frameRows]",
    ]) {
      expect(rename(source)).toBe(source);
    }
  });
});
