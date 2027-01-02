<script lang="ts">
  import type { Snippet } from "svelte";

  import { navigationLabel, navigationOwner } from "$lib/catalog/navigation";
  import type { DocsRouteMetadata } from "$lib/route-types";
  import { buildDocsCrumbs } from "$scripts/docs-breadcrumbs";

  import Breadcrumbs from "./Breadcrumbs.svelte";
  import DocsSidebar from "./DocsSidebar.svelte";
  import OnThisPage from "./OnThisPage.svelte";
  import PrevNext from "./PrevNext.svelte";

  const {
    route,
    path,
    children,
  }: {
    route: DocsRouteMetadata;
    path: string;
    children: Snippet;
  } = $props();

  let chapterDialog = $state<HTMLDialogElement>();
  const headings = $derived(route.headings ?? []);
  const displayTitle = $derived(
    navigationLabel(path) ?? route.title.replace(" — ggts", ""),
  );
  const owner = $derived(navigationOwner(path) ?? "docs");
  const crumbs = $derived(
    buildDocsCrumbs(path, displayTitle, owner === "reference"),
  );

  function openChapters(): void {
    chapterDialog?.showModal();
  }

  function closeChapters(): void {
    chapterDialog?.close();
  }

  function closeFromBackdrop(event: MouseEvent): void {
    if (event.target === chapterDialog) closeChapters();
  }
</script>

<a class="skip-link docs-skip" href="#guide-chapters-trigger"
  >Skip to docs navigation</a
>

<div class="docs-mobile-tools site-chrome">
  <button
    id="guide-chapters-trigger"
    type="button"
    aria-label="Open docs navigation"
    onclick={openChapters}>Menu</button
  >
  {#if headings.length > 0}
    <details>
      <summary>On this page</summary>
      <OnThisPage {headings} />
    </details>
  {/if}
</div>

<div
  class={["docs-layout", { "docs-layout--reference": owner === "reference" }]}
>
  <aside id="guide-chapters" class="docs-rail" tabindex="-1">
    <DocsSidebar {owner} {path} />
  </aside>

  <div class="docs-article">
    <Breadcrumbs {crumbs} />
    {@render children()}
    <PrevNext {path} />
  </div>

  <aside class="contents-rail">
    <OnThisPage {headings} />
  </aside>
</div>

<dialog
  class="chapter-dialog"
  bind:this={chapterDialog}
  onclick={closeFromBackdrop}
>
  <div class="chapter-dialog__panel">
    <div class="chapter-dialog__heading">
      <span>{owner === "docs" ? "Docs" : "Reference"}</span>
      <button
        type="button"
        aria-label={`Close ${owner} navigation`}
        onclick={closeChapters}>Close</button
      >
    </div>
    <DocsSidebar {owner} {path} onNavigate={closeChapters} />
  </div>
</dialog>
