<script lang="ts">
  import { base } from "$app/paths";

  import BrandMark from "./BrandMark.svelte";
</script>

<footer class="site-footer site-chrome">
  <div class="site-footer__inner">
    <div>
      <a
        class="site-brand site-brand--footer"
        href={`${base}/`}
        aria-label="ggts home"
      >
        <BrandMark size={24} class="site-brand__mark" />
        <span class="site-brand__wordmark">ggts</span>
      </a>
      <p>
        ggts is a fast agent-native implementation of the layered grammar of
        graphics, inspired by ggplot2
      </p>
    </div>
    <nav aria-label="Footer">
      <a href={`${base}/docs`}>Docs</a>
      <a href={`${base}/examples`}>Gallery</a>
      <a href={`${base}/themes`}>Themes</a>
      <a href={`${base}/palettes`}>Palettes</a>
      <a href={`${base}/reference`}>Reference</a>
      <a href={`${base}/schema/v0.json`}>JSON Schema</a>
      <a href="https://github.com/ggts-sh/ggts" rel="external">GitHub ↗</a>
    </nav>
  </div>
</footer>
