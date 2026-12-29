import { describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function sourceFiles(directory: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (path.endsWith(".ts")) out.push(path);
  }
  return out;
}

describe("temporal source gate", () => {
  it("keeps Date.parse out of shared spec/core success paths", () => {
    const roots = [
      join(import.meta.dir, "..", "src"),
      join(import.meta.dir, "..", "..", "core", "src"),
    ];
    const offenders = roots
      .flatMap((directory) => sourceFiles(directory))
      .filter((path) => readFileSync(path, "utf8").includes("Date.parse"));
    expect(offenders).toEqual([]);
  });

  it("never imports npm temporal-polyfill anywhere in spec source", () => {
    const specSrc = join(import.meta.dir, "..", "src");
    const offenders = sourceFiles(specSrc).filter((path) => {
      const text = readFileSync(path, "utf8");
      return (
        /from\s+["']temporal-polyfill(?:\/[^"']*)?["']/.test(text) ||
        /import\s*\(\s*["']temporal-polyfill(?:\/[^"']*)?["']\s*\)/.test(text) ||
        /require\s*\(\s*["']temporal-polyfill(?:\/[^"']*)?["']\s*\)/.test(text)
      );
    });
    expect(offenders).toEqual([]);
  });

  it("keeps temporal-core modules free of runtime typebox and schema imports", () => {
    const specSrc = join(import.meta.dir, "..", "src");
    const files = [
      "scale-temporal-config.ts",
      "scale-temporal-rules.ts",
      "validate-structure-style-bins.ts",
      "temporal-core-entry.ts",
      "temporal-iso.ts",
      "temporal-parse-core.ts",
      "temporal-parser-config.ts",
      "temporal-parse-format.ts",
      "temporal-parse.ts",
      "temporal-column.ts",
      "temporal-lean.ts",
      "remember-repeats.ts",
    ];
    for (const file of files) {
      const stripped = readFileSync(join(specSrc, file), "utf8")
        .replaceAll(/\/\*[\s\S]*?\*\//g, "")
        .replaceAll(/(^|[^:])\/\/.*$/gm, "$1");
      expect(stripped, file).not.toMatch(/from\s+["']typebox(?:\/[^"']*)?["']/);
      expect(stripped, file).not.toMatch(/from\s+["']\.\/temporal-parse-schema\.js["']/);
      const schemaFromRe = /from\s+["']\.\/schema\.js["']/g;
      let match: RegExpExecArray | null;
      while ((match = schemaFromRe.exec(stripped)) !== null) {
        const importAt = stripped.slice(0, match.index).lastIndexOf("import");
        const clause = importAt < 0 ? "" : stripped.slice(importAt, match.index);
        expect(/^import\s+type\b/.test(clause.trimStart()), file).toBe(true);
      }
    }
  });

  it("loads neither temporal-polyfill nor typebox when imported unbundled in Node ESM", () => {
    const specDir = join(import.meta.dir, "..");
    const script = `
      import * as nodeModule from "node:module";

      const seen = [];
      let close = () => {};
      if (typeof nodeModule.registerHooks === "function") {
        nodeModule.registerHooks({
          resolve(specifier, context, nextResolve) {
            const result = nextResolve(specifier, context);
            seen.push(result.url);
            return result;
          },
        });
      } else {
        const { MessageChannel } = await import("node:worker_threads");
        const { port1, port2 } = new MessageChannel();
        port1.on("message", (msg) => {
          if (msg.type === "resolved") seen.push(msg.url);
        });
        const hookSource = [
          "let port;",
          "export function initialize(data) { port = data.port; port.on('message', () => { port.postMessage({ type: 'flushed' }); port.close(); }); }",
          "export async function resolve(specifier, context, nextResolve) {",
          "  const result = await nextResolve(specifier, context);",
          "  port.postMessage({ type: 'resolved', url: result.url });",
          "  return result;",
          "}",
        ].join("\\n");
        nodeModule.register("data:text/javascript," + encodeURIComponent(hookSource), {
          parentURL: import.meta.url,
          data: { port: port2 },
          transferList: [port2],
        });
        close = async () => {
          await new Promise((resolve) => {
            port1.once("message", (msg) => { if (msg.type === "flushed") resolve(); });
            port1.postMessage("flush");
          });
          port1.close();
        };
      }

      const mod = await import("@ggts-sh/spec/temporal-core");
      const parsed = mod.parseIsoUtc("2024-03-05T06:07:08.5Z");
      if (!parsed.ok || parsed.precision !== "millisecond" || parsed.kind !== "datetime") {
        throw new Error("unexpected parseIsoUtc result: " + JSON.stringify(parsed));
      }
      const classified = mod.classifyLeanTemporalColumn(["2024-03-05", "2024-03-06"]);
      if (classified.fieldType !== "temporal") {
        throw new Error("unexpected classification: " + JSON.stringify(classified));
      }
      const column = mod.parseLeanTemporalColumn([new Date("2024-03-05T00:00:00Z"), "2024-03-06"]);
      if (column.fieldType !== "temporal" || column.decision.precision !== "millisecond") {
        throw new Error("unexpected lean column: " + JSON.stringify(column.decision));
      }

      await close();
      console.log(JSON.stringify(seen));
    `;
    const result = spawnSync("node", ["--input-type=module", "-e", script], {
      cwd: specDir,
      encoding: "utf8",
    });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    const urls = JSON.parse(result.stdout.trim()) as string[];
    expect(urls.some((url) => url.endsWith("/dist/temporal-core-entry.js"))).toBe(true);
    expect(
      urls.filter((url) => url.includes("temporal-polyfill") || url.includes("/typebox/")),
    ).toEqual([]);
  });
});
