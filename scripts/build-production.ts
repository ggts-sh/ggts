/**
 * Emit `packages/core/dist/production` from the built `packages/core/dist`.
 *
 * Bundlers select it through the `production` export condition. It differs from
 * the default build in three ways:
 *  - the text of coded errors, warnings, and diagnostics is short
 *    (production-build/short-messages.ts);
 *  - property names that only core uses are short
 *    (production-build/private-names.ts);
 *  - comments that no tool reads are gone.
 * Development builds and Node load the default build.
 *
 * Usage: bun scripts/build-production.ts   (runs in `bun run check`)
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { buildDiagnosticDocs } from "./diagnostic-docs";
import { applyEdits, parseModule, stringValue, walk } from "./production-build/ast";
import {
  countPropertyNames,
  findPrivateNames,
  renameEdits,
  shortNames,
} from "./production-build/private-names";
import { type AnchorOf, shortMessageEdits } from "./production-build/short-messages";

const PRODUCTION_DIR = "production";

interface PackageManifest {
  readonly exports: Record<string, string | Record<string, string>>;
}

/** Entry modules that the export map serves under the `production` condition. */
function productionEntries(packageDir: string): { module: string; types: string }[] {
  const manifest = JSON.parse(
    readFileSync(path.join(packageDir, "package.json"), "utf8"),
  ) as PackageManifest;
  return Object.values(manifest.exports).flatMap((target) =>
    typeof target === "string" || target["production"] === undefined
      ? []
      : [
          {
            module: path.resolve(packageDir, target["default"]!),
            types: path.resolve(packageDir, target["types"]!),
          },
        ],
  );
}

/** Comments that bundlers or license tools read. */
const KEPT_COMMENT = /[@#]__(?:PURE|NO_SIDE_EFFECTS)__|@license|@preserve|@vite-ignore|webpack|^!/;

function errorsPageAnchors(): AnchorOf {
  const docs = buildDiagnosticDocs();
  return (code, kind) => {
    const sources = kind === "error" ? ["pipeline"] : ["warning"];
    const entry = docs.find((doc) => doc.code === code && sources.includes(doc.source));
    if (entry === undefined) throw new Error(`The errors page has no ${kind} entry for "${code}".`);
    return entry.anchor;
  };
}

function withoutComments(file: string, source: string): string {
  const edits = parseModule(file, source)
    .comments.filter((comment) => !KEPT_COMMENT.test(comment.value))
    .map(({ start, end, value }) => ({ start, end, text: value.includes("\n") ? "\n" : " " }));
  return `${applyEdits(file, source, edits)
    .replaceAll(/[ \t]+$/gm, "")
    .replaceAll(/\n{2,}/g, "\n")
    .trim()}\n`;
}

/** The modules that the entries load, with short error text, by absolute path. */
function loadModules(entries: readonly string[], anchorOf: AnchorOf): Map<string, string> {
  const modules = new Map<string, string>();
  const queue = [...entries];
  for (const file of queue) {
    if (modules.has(file)) continue;
    const source = readFileSync(file, "utf8");
    const { program } = parseModule(file, source);
    modules.set(file, applyEdits(file, source, shortMessageEdits(program, source, anchorOf)));
    walk(program, (node) => {
      const target = stringValue(node["source"]);
      if (target?.startsWith(".") === true) queue.push(path.resolve(path.dirname(file), target));
    });
  }
  return modules;
}

function buildPackage(packageDir: string, anchorOf: AnchorOf): void {
  const dist = path.join(packageDir, "dist");
  const out = path.join(dist, PRODUCTION_DIR);
  rmSync(out, { recursive: true, force: true });
  const entries = productionEntries(packageDir);
  const modules = loadModules(
    entries.map((entry) => entry.module),
    anchorOf,
  );

  const uses = new Map<string, number>();
  for (const [file, source] of modules) countPropertyNames(parseModule(file, source).program, uses);
  const privateNames = findPrivateNames(
    packageDir,
    entries.map((entry) => entry.types),
  );
  const names = shortNames(
    new Map([...uses].filter(([name]) => privateNames.has(name))),
    new Set(uses.keys()),
  );

  for (const [file, source] of modules) {
    const renamed = applyEdits(file, source, renameEdits(parseModule(file, source).program, names));
    const output = path.join(out, path.relative(dist, file));
    mkdirSync(path.dirname(output), { recursive: true });
    writeFileSync(output, withoutComments(file, renamed));
  }
  console.log(
    `${path.relative(root, out)}: ${String(modules.size)} modules, ${String(names.size)} short property names.`,
  );
}

const root = path.resolve(import.meta.dir, "..");
buildPackage(path.join(root, "packages/core"), errorsPageAnchors());
