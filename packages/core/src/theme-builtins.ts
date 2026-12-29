/**
 * Built-in theme tables and token construction.
 *
 * Holds the frozen BUILTIN_THEMES / LEGACY_BUILTIN_THEMES registries, assembled
 * from the cohort tables in theme-builtins-{core,ggthemes,publication}.ts; the
 * edition-1 overlay lives in theme-builtins-legacy.ts. Token construction is
 * theme-construct.ts; resolution is theme-resolve.ts.
 */
import type { ThemeName } from "@ggts-sh/spec";
import {
  WEB_DEFAULT_THEME,
  WEB_DEFAULT_THEME_EDITION_4,
  type ThemeTokens,
} from "./theme-construct.js";
import { CORE_BUILTIN_THEMES } from "./theme-builtins-core.js";
import { SOLARIZED_BUILTIN_THEMES } from "./theme-builtins-ggthemes.js";
import { PUBLICATION_BUILTIN_THEMES } from "./theme-builtins-publication.js";
import { legacyBuiltinThemes } from "./theme-builtins-legacy.js";

export type { ThemeTokens } from "./theme-construct.js";
export { themed } from "./theme-construct.js";

/** Edition-2 catalog, retained for specs stamped before the web-native default. */
export const EDITION_2_BUILTIN_THEMES: Readonly<Record<ThemeName, ThemeTokens>> =
  /* @__PURE__ */ Object.freeze({
    ...CORE_BUILTIN_THEMES,
    ...SOLARIZED_BUILTIN_THEMES,
    ...PUBLICATION_BUILTIN_THEMES,
  });

/** Edition-3 catalog; only the unnamed default changes from edition 2. */
export const EDITION_3_BUILTIN_THEMES: Readonly<Record<ThemeName, ThemeTokens>> =
  /* @__PURE__ */ Object.freeze({
    ...EDITION_2_BUILTIN_THEMES,
    default: WEB_DEFAULT_THEME,
  });

/** Current edition-4 catalog; web-native captions align left by default. */
export const BUILTIN_THEMES: Readonly<Record<ThemeName, ThemeTokens>> =
  /* @__PURE__ */ Object.freeze({
    ...EDITION_3_BUILTIN_THEMES,
    default: WEB_DEFAULT_THEME_EDITION_4,
  });

export const LEGACY_BUILTIN_THEMES: Readonly<Record<ThemeName, ThemeTokens>> =
  /* @__PURE__ */ legacyBuiltinThemes(EDITION_2_BUILTIN_THEMES);
