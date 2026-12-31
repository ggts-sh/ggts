<script lang="ts">
  import { base } from "$app/paths";
  import { onMount } from "svelte";

  import {
    readDocsAppearance,
    toggleDocsAppearance,
    writeDocsAppearance,
    type DocsAppearance,
  } from "$lib/docs-appearance";
  import { primaryNavLinks } from "$lib/primary-nav-links";
  import { primaryNavigationOwner } from "$lib/routes-nav";
  import type { DocsRouteMetadata } from "$lib/route-types";
  import type { Component } from "svelte";

  import BrandMark from "./BrandMark.svelte";

  type SiteSearchApi = { open: (trigger: HTMLElement) => void };

  const { path, route }: { path: string; route?: DocsRouteMetadata } = $props();
  const owner = $derived(primaryNavigationOwner(route));

  let menu = $state<HTMLDialogElement>();
  let search = $state<SiteSearchApi | undefined>();
  // Dynamic component; bind:this is narrowed via $effect after mount.
  let SiteSearch = $state<Component | null>(null);
  /** Open target while SiteSearch is mounting (first open only). */
  let pendingSearchTrigger = $state<HTMLElement | null>(null);
  let appearance = $state<DocsAppearance>("light");

  const links = $derived(primaryNavLinks(path, owner));

  function syncAppearance(): void {
    appearance = readDocsAppearance();
  }

  function toggleAppearance(): void {
    syncAppearance();
    appearance = toggleDocsAppearance(appearance);
    writeDocsAppearance(appearance);
  }

  function openMenu(): void {
    menu?.showModal();
  }

  /**
   * Search UI + index stay off the first-paint graph. Mount the dialog on the
   * first open, then call open() once bind:this is set.
   */
  async function openSearch(event: MouseEvent): Promise<void> {
    if (!(event.currentTarget instanceof HTMLElement)) return;
    const trigger = event.currentTarget;
    if (search !== undefined) {
      search.open(trigger);
      return;
    }
    pendingSearchTrigger = trigger;
    if (SiteSearch === null) {
      const mod = await import("./SiteSearch.svelte");
      SiteSearch = mod.default;
    }
  }

  $effect(() => {
    const api = search;
    const trigger = pendingSearchTrigger;
    if (api === undefined || trigger === null) return;
    pendingSearchTrigger = null;
    api.open(trigger);
  });

  function closeMenu(): void {
    menu?.close();
  }

  function closeFromBackdrop(event: MouseEvent): void {
    if (event.target === menu) closeMenu();
  }

  onMount(syncAppearance);
</script>

<header class="site-header site-chrome">
  <div class="site-header__inner">
    <div class="site-identity">
      <a class="site-brand" href={`${base}/`} aria-label="ggts home">
        <BrandMark />
        <span>ggts</span>
      </a>
      <span class="site-version"
        ><span class="visually-hidden">Documentation for version</span> v1.0</span
      >
    </div>

    <nav class="desktop-nav" aria-label="Primary">
      {#each links as link (link.href)}
        <a
          href={`${base}${link.href}`}
          aria-current={link.active ? "page" : undefined}>{link.label}</a
        >
      {/each}
    </nav>

    <div class="site-actions desktop-actions">
      <button type="button" class="search-trigger" onclick={openSearch}>
        Search <span class="visually-hidden">documentation</span>
      </button>
      <button type="button" class="appearance" onclick={toggleAppearance}>
        {appearance === "dark" ? "Light" : "Dark"}
        <span class="visually-hidden">appearance</span>
      </button>
      <a
        class="github-link"
        href="https://github.com/ggts-sh/ggts"
        rel="external"
        aria-label="GitHub"
        title="GitHub"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          fill="currentColor"
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <path
            d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
          />
        </svg>
      </a>
    </div>

    <button
      type="button"
      class="mobile-search-trigger"
      aria-label="Search documentation"
      onclick={openSearch}>Search</button
    >

    <button
      type="button"
      class="menu-trigger"
      aria-label="Open site menu"
      onclick={openMenu}
    >
      <span aria-hidden="true"></span><span aria-hidden="true"></span><span
        aria-hidden="true"
      ></span>
    </button>
  </div>
</header>

<dialog class="site-menu" bind:this={menu} onclick={closeFromBackdrop}>
  <div class="site-menu__panel">
    <div class="site-menu__heading">
      <span>Navigate</span>
      <button type="button" aria-label="Close site menu" onclick={closeMenu}
        >Close</button
      >
    </div>
    <nav aria-label="Primary">
      {#each links as link (link.href)}
        <a
          href={`${base}${link.href}`}
          aria-current={link.active ? "page" : undefined}
          onclick={closeMenu}>{link.label}</a
        >
      {/each}
      <a
        href="https://github.com/ggts-sh/ggts"
        rel="external"
        onclick={closeMenu}>GitHub ↗</a
      >
    </nav>
    <button
      type="button"
      class="appearance mobile-appearance"
      onclick={toggleAppearance}
    >
      Use {appearance === "dark" ? "light" : "dark"} appearance
    </button>
  </div>
</dialog>

{#if SiteSearch}
  <SiteSearch
    bind:this={
      () => search,
      (value) => {
        search = value as unknown as SiteSearchApi | undefined;
      }
    }
  />
{/if}
