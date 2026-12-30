/**
 * Emit `packages/core/dist/production` from the built `packages/core/dist`.
 *
 * Bundlers select it through the `production` export condition. It differs from
 * the default build in two ways: the text of coded errors, warnings, and
 * diagnostics is short (see production-build/short-messages.ts), and comments
 * that no tool reads are gone. Development builds and Node keep the full text.
 *
 * Usage: bun scripts/build-production.ts   (runs in `bun run check`)
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { buildDiagnosticDocs } from "./diagnostic-docs";
import {
  applyEdits,
  type Edit,
  isNode,
  parseModule,
  stringValue,
  walk,
} from "./production-build/ast";
import { type AnchorOf, shortMessageEdits } from "./production-build/short-messages";

const PRODUCTION_DIR = "production";

interface PackageManifest {
  readonly exports: Record<string, string | Record<string, string>>;
}

/** Entry modules that the export map serves under the `production` condition. */
function productionEntries(packageDir: string): string[] {
  const manifest = JSON.parse(
    readFileSync(path.join(packageDir, "package.json"), "utf8"),
  ) as PackageManifest;
  return Object.values(manifest.exports).flatMap((target) => {
    const file = typeof target === "string" ? undefined : target["production"];
    return file === undefined ? [] : [file.replace(`/dist/${PRODUCTION_DIR}/`, "/dist/")];
  });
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

function buildPackage(packageDir: string, anchorOf: AnchorOf): number {
  const dist = path.join(packageDir, "dist");
  const out = path.join(dist, PRODUCTION_DIR);
  rmSync(out, { recursive: true, force: true });
  const queue = productionEntries(packageDir).map((file) => path.resolve(packageDir, file));
  const seen = new Set(queue);
  for (const file of queue) {
    const source = readFileSync(file, "utf8");
    const { program, comments } = parseModule(file, source);
    const edits: Edit[] = shortMessageEdits(program, source, anchorOf);
    for (const comment of comments) {
      if (KEPT_COMMENT.test(comment.value)) continue;
      if (edits.some((edit) => edit.start <= comment.start && comment.end <= edit.end)) continue;
      const text = comment.value.includes("\n") ? "\n" : " ";
      edits.push({ start: comment.start, end: comment.end, text });
    }
    walk(program, (node) => {
      const target = stringValue(node["source"]);
      if (!isNode(node["source"]) || target === undefined || !target.startsWith(".")) return;
      const imported = path.resolve(path.dirname(file), target);
      if (seen.has(imported)) return;
      seen.add(imported);
      queue.push(imported);
    });
    const output = path.join(out, path.relative(dist, file));
    mkdirSync(path.dirname(output), { recursive: true });
    writeFileSync(
      output,
      `${applyEdits(file, source, edits)
        .replaceAll(/[ \t]+$/gm, "")
        .replaceAll(/\n{2,}/g, "\n")
        .trim()}\n`,
    );
  }
  return queue.length;
}

const root = path.resolve(import.meta.dir, "..");
const modules = buildPackage(path.join(root, "packages/core"), errorsPageAnchors());
console.log(`packages/core/dist/${PRODUCTION_DIR}: ${String(modules)} modules.`);
