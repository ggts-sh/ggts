<script lang="ts">
  import { base } from "$app/paths";

  import { primaryNavLinks } from "$lib/primary-nav-links";

  import BrandMark from "./BrandMark.svelte";

  const repository = "https://github.com/ggts-sh/ggts";
</script>

<footer class="site-footer site-chrome">
  <div class="site-footer__inner">
    <div>
      <a class="site-brand" href={`${base}/`} aria-label="ggts home">
        <BrandMark size={22} />
        <span>ggts</span>
      </a>
      <p>
        ggts is a fast agent-native implementation of the grammar of graphics in
        TypeScript, inspired by ggplot2.
      </p>
    </div>
    <nav aria-label="Footer">
      <ul>
        {#each primaryNavLinks("") as link (link.href)}
          <li><a href={`${base}${link.href}`}>{link.label}</a></li>
        {/each}
      </ul>
      <ul>
        <li><a href={`${base}/guide/changelog`}>Changelog</a></li>
        <li><a href={`${base}/roadmap`}>Roadmap</a></li>
        <li><a href={`${base}/llms.txt`}>llms.txt</a></li>
        <li><a href={`${base}/schema/v1.json`}>Schema</a></li>
        <li><a href={repository} rel="external">GitHub</a></li>
        <li>
          <a href={`${repository}/blob/main/LICENSE`} rel="external"
            >MIT license</a
          >
        </li>
      </ul>
    </nav>
  </div>
</footer>
