import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

import { resolveDocsBuildConfig } from "./build-mode.ts";
import { docsCspDirectives } from "./csp.ts";

const build = resolveDocsBuildConfig({
  mode: process.env.DOCS_BUILD_MODE,
  basePath: process.env.BASE_PATH,
});

/** @type {import('@sveltejs/kit').Config} */
export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({ fallback: "404.html" }),
    paths: { base: build.base },
    csp: {
      mode: "hash",
      directives: docsCspDirectives(build.mode),
    },
    prerender: {
      handleMissingId: ({ message }) => {
        throw new Error(message);
      },
    },
    alias: {
      // The shared example corpus (plan: "one source, three uses"). The docs
      // site is one consumer; tests/visual and llms-full.txt are the others.
      $examples: "../../examples",
      // Builders of the guide pages and the agent feeds, with their tests.
      $scripts: "../../scripts",
      // Reference tables that no package entry exports. The built modules, so
      // that they share the tables that @ggts-sh/spec loads.
      $spec: "../../packages/spec/dist",
    },
  },
};
