/**
 * Stat/geom name → family register function name, for "not registered in
 * this build" error hints (#1420). Pure strings by design: importing the
 * actual register functions here would pull the whole registration graph
 * into the lean `@ggts-sh/core/render` bundle and undo tree-shaking.
 *
 * Coverage mirrors the register-*.ts family modules one-for-one; the drift
 * guards in tests/register-hints.test.ts fail if a family module lands
 * without a matching hint entry. Basic-tier names point at their granular
 * headless registration family while the fallback still names
 * registerBasic()/registerAll().
 */

function registerNameFor(name: string): string {
  return (
    "register" +
    name
      .split("_")
      .map((part) => part[0]!.toUpperCase() + part.slice(1))
      .join("")
  );
}

function buildHintMap(
  standardNames: string,
  overrides: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> {
  const map: Record<string, string> = { ...overrides };
  for (const name of standardNames.split(" ")) {
    map[name] = registerNameFor(name);
  }
  return map;
}

/** Specialty stat name → family register function (from @ggts-sh/core or @ggts-sh/svelte). */
export const STAT_REGISTER_HINTS: Readonly<Record<string, string>> = /* @__PURE__ */ buildHintMap(
  "align bin bin_2d boxplot connect contour density density_2d density_2d_filled ecdf ellipse function manual qq qq_line quantile sf smooth summary summary_bin summary_rolling unique",
  {
    count: "registerBasicPoints",
    sum: "registerBasicBars",
    bin_hex: "registerHex",
    bindot: "registerDotplot",
    sf_coordinates: "registerSfText",
    ydensity: "registerViolin",
  },
);

/** Specialty geom name → family register function (from @ggts-sh/core or @ggts-sh/svelte). */
export const GEOM_REGISTER_HINTS: Readonly<Record<string, string>> = /* @__PURE__ */ buildHintMap(
  "abline bin_2d boxplot contour crossbar curve density_2d density_2d_filled dotplot errorbar function hex linerange map pointrange polygon qq qq_line quantile raster rug sf sf_label sf_text smooth spoke tile violin",
  {
    area: "registerBasicAreas",
    bar: "registerBasicBars",
    blank: "registerBasicRects",
    col: "registerBasicBars",
    count: "registerBasicPoints",
    density: "registerBasicAreas",
    label: "registerBasicGlyphs",
    line: "registerBasicLines",
    path: "registerBasicLines",
    point: "registerBasicPoints",
    rect: "registerBasicRects",
    ribbon: "registerBasicAreas",
    rule: "registerBasicSegments",
    segment: "registerBasicSegments",
    step: "registerBasicLines",
    text: "registerBasicGlyphs",
  },
);

export function statRegisterHint(stat: string): string | undefined {
  return STAT_REGISTER_HINTS[stat];
}

export function geomRegisterHint(geom: string): string | undefined {
  return GEOM_REGISTER_HINTS[geom];
}

export function isBasicRegisterHint(family: string): boolean {
  return family.startsWith("registerBasic");
}
