/**
 * Facet and polar registration: single-panel Cartesian charts stay off facet
 * and polar modules.
 *
 * Seam A (in-process) confirms registerBasic()/registerAll() install both
 * runtimes. Seam B runs in a fresh process where bunfig preload is absent.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "bun:test";

import { getCoordTransformRuntime } from "../src/pipeline/coord-transform-registry.ts";
import { getFacetRuntime } from "../src/pipeline/facet-registry.ts";
import { getPolarRuntime } from "../src/pipeline/polar-registry.ts";
import { registerCoordTransform } from "../src/pipeline/register-coord-transform.ts";
import { registerFacets } from "../src/pipeline/register-facets.ts";
import { registerPolar } from "../src/pipeline/register-polar.ts";
import { registerAll, registerBasic } from "../src/register.ts";

describe("facets, coord transform, and polar registration (Seam A)", () => {
  it("registerBasic and registerAll install facet, coord-transform, and polar runtimes", () => {
    registerBasic();
    registerAll();
    expect(getFacetRuntime()).not.toBeNull();
    expect(getCoordTransformRuntime()).not.toBeNull();
    expect(getPolarRuntime()).not.toBeNull();
    expect(() => {
      registerFacets();
      registerCoordTransform();
      registerPolar();
    }).not.toThrow();
  });
});

describe("facets and polar registration (Seam B)", () => {
  it("unregistered facet specs throw PipelineError until registerFacets()", () => {
    const coreRoot = path.resolve(import.meta.dir, "..");
    const script = `
      import { PipelineError, renderToSVGString } from ${JSON.stringify(path.join(coreRoot, "src", "headless-entry.ts"))};
      import { registerBandGuide, registerBasicPoints, registerFacets } from ${JSON.stringify(path.join(coreRoot, "src", "headless-register-entry.ts"))};

      const rows = [
        { x: 1, y: 2, g: "a" },
        { x: 2, y: 3, g: "b" },
      ];
      const spec = (data, facet) => ({
        data: { values: data },
        aes: { x: "x", y: "y" },
        layers: [{ geom: "point" }],
        ...(facet !== undefined && { facet }),
      });
      const attempt = (fn) => {
        try {
          fn();
          return { ok: true };
        } catch (error) {
          return {
            ok: false,
            isPipelineError: error instanceof PipelineError,
            code: error instanceof PipelineError ? error.code : null,
            path: error instanceof PipelineError ? error.path : null,
            message: String(error instanceof Error ? error.message : error),
          };
        }
      };

      registerBasicPoints();
      registerBandGuide();

      const out = {
        plain: attempt(() => renderToSVGString(spec(rows), { width: 240, height: 160 })),
        wrapBefore: attempt(() =>
          renderToSVGString(spec(rows, { wrap: "g" }), { width: 240, height: 160 }),
        ),
        gridBefore: attempt(() =>
          renderToSVGString(spec(rows, { cols: "g" }), { width: 240, height: 160 }),
        ),
        emptyFacetBefore: attempt(() =>
          renderToSVGString(spec([], { wrap: "g" }), { width: 240, height: 160 }),
        ),
      };

      registerFacets();
      out.wrapAfter = attempt(() =>
        renderToSVGString(spec(rows, { wrap: "g" }), { width: 240, height: 160 }),
      );
      out.gridAfter = attempt(() =>
        renderToSVGString(spec(rows, { cols: "g" }), { width: 240, height: 160 }),
      );
      console.log(JSON.stringify(out));
    `;
    const proc = spawnSync(process.execPath, ["-e", script], {
      cwd: coreRoot,
      encoding: "utf8",
    });
    expect(proc.status).toBe(0, proc.stderr || proc.stdout);
    const out = JSON.parse(proc.stdout.trim().split("\n").at(-1) ?? "{}") as Record<
      string,
      {
        ok: boolean;
        isPipelineError?: boolean;
        code?: string | null;
        path?: string | null;
        message?: string;
      }
    >;
    expect(out.plain?.ok).toBe(true);
    for (const key of ["wrapBefore", "gridBefore", "emptyFacetBefore"] as const) {
      expect(out[key]?.ok).toBe(false);
      expect(out[key]?.isPipelineError).toBe(true);
      expect(out[key]?.code).toBe("unsupported-param");
      expect(out[key]?.path).toBe("/facet");
      expect(out[key]?.message).toContain("registerFacets");
    }
    expect(out.wrapAfter?.ok).toBe(true);
    expect(out.gridAfter?.ok).toBe(true);
  }, 60_000);

  it("unregistered polar/radial specs throw PipelineError until registerPolar()", () => {
    const coreRoot = path.resolve(import.meta.dir, "..");
    const script = `
      import { PipelineError, renderToSVGString } from ${JSON.stringify(path.join(coreRoot, "src", "headless-entry.ts"))};
      import { registerBandGuide, registerBasicBars, registerBasicPoints, registerPolar } from ${JSON.stringify(path.join(coreRoot, "src", "headless-register-entry.ts"))};

      const rows = [
        { k: "a", v: 10 },
        { k: "b", v: 20 },
      ];
      const spec = (coord) => ({
        data: { values: rows },
        aes: { x: "k", y: "v" },
        layers: [{ geom: "col" }],
        ...(coord !== undefined && { coord }),
      });
      const attempt = (fn) => {
        try {
          fn();
          return { ok: true };
        } catch (error) {
          return {
            ok: false,
            isPipelineError: error instanceof PipelineError,
            code: error instanceof PipelineError ? error.code : null,
            path: error instanceof PipelineError ? error.path : null,
            message: String(error instanceof Error ? error.message : error),
          };
        }
      };

      registerBasicBars();
      registerBasicPoints();
      registerBandGuide();

      const out = {
        cartesian: attempt(() => renderToSVGString(spec(), { width: 240, height: 160 })),
        polarBefore: attempt(() =>
          renderToSVGString(spec({ type: "radial", clip: true }), { width: 240, height: 160 }),
        ),
        radialBefore: attempt(() =>
          renderToSVGString(spec({ type: "radial", innerRadius: 0.4 }), {
            width: 240,
            height: 160,
          }),
        ),
      };

      registerPolar();
      out.polarAfter = attempt(() =>
        renderToSVGString(spec({ type: "radial", clip: true }), { width: 240, height: 160 }),
      );
      out.radialAfter = attempt(() =>
        renderToSVGString(spec({ type: "radial", innerRadius: 0.4 }), {
          width: 240,
          height: 160,
        }),
      );
      console.log(JSON.stringify(out));
    `;
    const proc = spawnSync(process.execPath, ["-e", script], {
      cwd: coreRoot,
      encoding: "utf8",
    });
    expect(proc.status).toBe(0, proc.stderr || proc.stdout);
    const out = JSON.parse(proc.stdout.trim().split("\n").at(-1) ?? "{}") as Record<
      string,
      {
        ok: boolean;
        isPipelineError?: boolean;
        code?: string | null;
        path?: string | null;
        message?: string;
      }
    >;
    expect(out.cartesian?.ok).toBe(true);
    for (const key of ["polarBefore", "radialBefore"] as const) {
      expect(out[key]?.ok).toBe(false);
      expect(out[key]?.isPipelineError).toBe(true);
      expect(out[key]?.code).toBe("unsupported-param");
      expect(out[key]?.path).toBe("/coord");
      expect(out[key]?.message).toContain("registerPolar");
    }
    expect(out.polarAfter?.ok).toBe(true);
    expect(out.radialAfter?.ok).toBe(true);
  }, 60_000);

  it("unregistered coord.type=transform throws PipelineError until registerCoordTransform()", () => {
    const coreRoot = path.resolve(import.meta.dir, "..");
    const script = `
      import { PipelineError, renderToSVGString } from ${JSON.stringify(path.join(coreRoot, "src", "headless-entry.ts"))};
      import { registerBasicPoints, registerCoordTransform } from ${JSON.stringify(path.join(coreRoot, "src", "headless-register-entry.ts"))};

      const rows = [
        { x: 1, y: 2 },
        { x: 10, y: 20 },
      ];
      const spec = (coord) => ({
        data: { values: rows },
        aes: { x: "x", y: "y" },
        layers: [{ geom: "point" }],
        coord,
      });
      const attempt = (fn) => {
        try {
          fn();
          return { ok: true };
        } catch (error) {
          return {
            ok: false,
            isPipelineError: error instanceof PipelineError,
            code: error instanceof PipelineError ? error.code : null,
            path: error instanceof PipelineError ? error.path : null,
            message: String(error instanceof Error ? error.message : error),
          };
        }
      };

      registerBasicPoints();

      const out = {
        transformBefore: attempt(() =>
          renderToSVGString(spec({ type: "transform", x: { transform: "log10" } }), {
            width: 240,
            height: 160,
          }),
        ),
        polarWithoutTransform: attempt(() =>
          renderToSVGString(spec({ type: "radial" }), { width: 240, height: 160 }),
        ),
      };

      registerCoordTransform();
      out.transformAfter = attempt(() =>
        renderToSVGString(spec({ type: "transform", x: { transform: "log10" } }), {
          width: 240,
          height: 160,
        }),
      );
      out.polarStillMissing = attempt(() =>
        renderToSVGString(spec({ type: "radial" }), { width: 240, height: 160 }),
      );
      console.log(JSON.stringify(out));
    `;
    const proc = spawnSync(process.execPath, ["-e", script], {
      cwd: coreRoot,
      encoding: "utf8",
    });
    expect(proc.status).toBe(0, proc.stderr || proc.stdout);
    const out = JSON.parse(proc.stdout.trim().split("\n").at(-1) ?? "{}") as Record<
      string,
      {
        ok: boolean;
        isPipelineError?: boolean;
        code?: string | null;
        path?: string | null;
        message?: string;
      }
    >;
    expect(out.transformBefore?.ok).toBe(false);
    expect(out.transformBefore?.isPipelineError).toBe(true);
    expect(out.transformBefore?.code).toBe("unsupported-param");
    expect(out.transformBefore?.path).toBe("/coord");
    expect(out.transformBefore?.message).toContain("registerCoordTransform");

    expect(out.polarWithoutTransform?.ok).toBe(false);
    expect(out.polarWithoutTransform?.message).toContain("registerPolar");

    expect(out.transformAfter?.ok).toBe(true);
    expect(out.polarStillMissing?.ok).toBe(false);
    expect(out.polarStillMissing?.message).toContain("registerPolar");
  }, 60_000);
});
