/**
 * The production build of @ggts-sh/core (`dist/production`), which bundlers select
 * through the `production` export condition. It must act like the default build:
 * only the text of coded errors, warnings, and diagnostics is shorter, and only
 * private property names are.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { EXAMPLES } from "../examples/manifest";
import corePackage from "../packages/core/package.json";
import * as full from "../packages/core/dist/index.js";
import { guideMarkdown } from "./guide-files";
import { renderMarkdown } from "./guide-markdown";
import { applyEdits, parseModule } from "./production-build/ast";
import { shortMessageEdits } from "./production-build/short-messages";

type Core = typeof full;
type Spec = Parameters<Core["runPipeline"]>[0];

// The production files have no .d.ts files of their own: the export map takes
// `types` from the default build.
const PRODUCTION_ENTRY: string = "../packages/core/dist/production/index.js";
const production = (await import(PRODUCTION_ENTRY)) as Core;

const size = { width: 640, height: 400 };
const ERRORS_PAGE = "https://ggts.sh/guide/errors#";

function pointSpec(aes: Record<string, unknown>): Spec {
  return {
    data: { values: [{ x: 1, y: 2 }] },
    layers: [{ geom: "point", aes: { x: { field: "x" }, y: { field: "y" }, ...aes } }],
  } as unknown as Spec;
}

function thrownBy(run: () => unknown): Error & { code?: string; path?: string } {
  try {
    run();
  } catch (error) {
    return error as Error & { code?: string; path?: string };
  }
  throw new Error("expected an error");
}

async function exportedNames(file: string): Promise<string[]> {
  return Object.keys((await import(`../packages/core/${file}`)) as object).toSorted();
}

function render(core: Core, spec: Spec) {
  const { scene, scales, domains, guidePlans, warnings, advisories } = core.runPipeline(spec, size);
  return {
    // As JSON, because the model also has functions, which are never equal. A
    // trained scale has warnings, and their text is short in production.
    model: JSON.stringify({ scene, scales, domains, guidePlans }, (key, value: unknown) =>
      key === "message" ? undefined : value,
    ),
    svg: core.renderToSVGString(spec, size),
    warnings: warnings.map((warning) => warning.code),
    advisories,
  };
}

function shorten(source: string): string {
  const { program } = parseModule("sample.js", source);
  return applyEdits(
    "sample.js",
    source,
    shortMessageEdits(program, source, (code) => code),
  );
}

const long = "This sentence is longer than the link that replaces it in production.";

/** A function with a text constant and one statement. */
const withConstant = (use: string): string => `function f() { const message = "${long}"; ${use} }`;

describe("production build of @ggts-sh/core", () => {
  it("links only entries that the Diagnostics page has", () => {
    const ids = new Set(
      [...renderMarkdown(guideMarkdown("errors")).matchAll(/ id="([^"]+)"/g)].map(
        (match) => match[1]!,
      ),
    );
    const build = join(import.meta.dir, "../packages/core/dist/production");
    const links = [...new Bun.Glob("**/*.js").scanSync(build)].flatMap((file) =>
      [...readFileSync(join(build, file), "utf8").matchAll(/guide\/errors#([a-z0-9-]+)/g)].map(
        (match) => match[1]!,
      ),
    );
    expect(links.length).toBeGreaterThan(100);
    expect(links.filter((link) => !ids.has(link))).toEqual([]);
  });

  it("replaces a long error text by its errors-page link and the values", () => {
    const spec = pointSpec({ size: { value: -4 } });
    const complete = thrownBy(() => full.runPipeline(spec, size));
    const short = thrownBy(() => production.runPipeline(spec, size));
    expect(complete.message).not.toContain(ERRORS_PAGE);
    expect({ name: short.name, code: short.code, path: short.path }).toEqual({
      name: "PipelineError",
      code: complete.code,
      path: complete.path,
    });
    expect(short.message).toBe(`${ERRORS_PAGE}${complete.code!} size`);
  });

  it("exports the same names from every entry", async () => {
    for (const [entry, target] of Object.entries(corePackage.exports)) {
      if (!("production" in target)) continue;
      expect(await exportedNames(target.production), entry).toEqual(
        await exportedNames(target.default),
      );
    }
  });

  it("renders every gallery example to the same model and SVG with the same warnings", async () => {
    for (const core of [full, production]) core.registerAll();
    for (const { id } of EXAMPLES) {
      const { default: spec } = (await import(`../examples/${id}/spec.ts`)) as { default: Spec };
      expect(render(production, spec), id).toEqual(render(full, spec));
    }
  }, 60_000);
});

describe("short message rules", () => {
  it("keeps the values of concatenated and conditional text", () => {
    expect(
      shorten(
        `warn({ code: "a", message: \`\${n} rows. ${long}\` + (f ? \` Field \${f}.\` : "") });`,
      ),
    ).toBe(`warn({ code: "a", message: \`${ERRORS_PAGE}a \${n}\${f ? \`; \${f}\` : \`\`}\` });`);
  });

  it("shortens a text constant of the same function, and no other constant", () => {
    expect(shorten(withConstant('throw new PipelineError("a", "/x", message);'))).toBe(
      `function f() { const message = "${ERRORS_PAGE}a"; throw new PipelineError("a", "/x", message); }`,
    );
    const unrelated = withConstant("return message;");
    expect(shorten(unrelated)).toBe(unrelated);
  });

  it("keeps text that takes less space than its link", () => {
    const source = 'throw new PipelineError("a", "/x", `Unknown name ${name}.`);';
    expect(shorten(source)).toBe(source);
  });

  it("keeps a registration error, which names the function to call", () => {
    const source =
      'throw new PipelineError("a", "/facet", "Facet layout is not registered in this build. Call registerFacets() from @ggts-sh/core/headless/register at startup.");';
    expect(shorten(source)).toBe(source);
  });

  it("keeps passed-on text, advice, and errors without a code", () => {
    for (const source of [
      'throw new PipelineError("a", "/x", error.message);',
      `advise({ code: "a", chosen: "${long}", howToOverride: "${long}" });`,
      `throw new TypeError("${long}");`,
    ]) {
      expect(shorten(source)).toBe(source);
    }
  });
});
