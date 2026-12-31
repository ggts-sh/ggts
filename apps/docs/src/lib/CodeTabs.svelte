<script lang="ts">
  /**
   * One code panel with a tab for each representation. `height` or the first
   * tab sets the height of the panel. Longer code scrolls inside it, so the
   * page below does not move when the reader changes tabs.
   */
  import {
    COPY_CODE_CONTROL,
    COPY_STATUS,
    highlightedCode,
  } from "$lib/code-block";
  import { nextRovingTabIndex } from "$lib/tab-roving";

  interface Tab {
    label: string;
    code: string;
    language: string;
  }

  const {
    tabs,
    height,
  }: {
    tabs: readonly Tab[];
    /** CSS height of the panel, for a panel beside other content. */
    height?: string;
  } = $props();

  let active = $state(0);
  const tabsetId = $props.id();
  const panelId = `${tabsetId}-panel`;

  function html(tab: Tab | undefined): string {
    return tab === undefined
      ? ""
      : `<pre>${highlightedCode(tab.code, tab.language)}</pre>`;
  }

  const activeHtml = $derived(html(tabs[active]));
  const firstHtml = $derived(html(tabs[0]));

  function handleTabKey(event: KeyboardEvent, index: number): void {
    const next = nextRovingTabIndex(event.key, index, tabs.length);
    if (next === null) return;
    event.preventDefault();
    active = next;
    const target = event.currentTarget;
    if (!(target instanceof HTMLButtonElement)) return;
    const buttons =
      target.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons?.[next]?.focus();
  }
</script>

<div class="code-block code-tabs" data-copy-block>
  <div class="bar">
    <div class="tabs" role="tablist" aria-label="Code representations">
      {#each tabs as tab, i (tab.label)}
        <button
          id={`${tabsetId}-tab-${String(i)}`}
          type="button"
          role="tab"
          aria-controls={panelId}
          aria-selected={i === active}
          tabindex={i === active ? 0 : -1}
          onclick={() => {
            active = i;
          }}
          onkeydown={(event) => {
            handleTabKey(event, i);
          }}
        >
          {tab.label}
        </button>
      {/each}
    </div>
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- static markup from code-block.ts -->
    {@html COPY_CODE_CONTROL}
  </div>
  <div
    class="panel"
    id={panelId}
    role="tabpanel"
    aria-labelledby={`${tabsetId}-tab-${String(active)}`}
    style:height
  >
    <!-- A new element for each tab, so that the code starts at its first line. -->
    {#key active}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (scrollable code must be keyboard reachable) -->
      <div
        class="code"
        class:over={height !== undefined || active !== 0}
        role="region"
        aria-label="Code example"
        tabindex="0"
        data-copy-source
      >
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- code-block.ts escapes the source -->
        {@html activeHtml}
      </div>
    {/key}
    {#if height === undefined && active !== 0}
      <div class="code height" aria-hidden="true">
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- code-block.ts escapes the source -->
        {@html firstHtml}
      </div>
    {/if}
  </div>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- static markup from code-block.ts -->
  {@html COPY_STATUS}
</div>

<style>
  .bar {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0.5rem 0 1rem;
    border-bottom: 1px solid var(--site-line);
  }

  .tabs {
    display: flex;
    min-width: 0;
    flex: 1;
    gap: 1.1rem;
    overflow-x: auto;
    scrollbar-width: none;
  }

  [role="tab"] {
    min-height: 44px;
    flex: 0 0 auto;
    padding: 0.15rem 0 0;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    color: var(--site-muted);
    cursor: pointer;
    font: 500 0.82rem/1 var(--site-font);
  }

  [role="tab"][aria-selected="true"] {
    border-bottom-color: var(--site-accent);
    color: var(--site-ink);
  }

  @media (hover: hover) and (pointer: fine) {
    [role="tab"]:hover {
      color: var(--site-ink);
    }
  }

  /* The card clips its corners, so the focus ring stays inside. */
  [role="tab"]:focus-visible,
  .code:focus-visible {
    outline-offset: -3px;
  }

  @media (max-width: 30rem) {
    .bar {
      padding: 0 0 0 0.75rem;
    }

    .tabs {
      gap: 0.8rem;
    }

    [role="tab"] {
      font-size: 0.78rem;
    }
  }

  /* Forced colors paint a transparent border, so every tab would look selected. */
  @media (forced-colors: active) {
    [role="tab"] {
      border-bottom-color: Canvas;
    }

    [role="tab"][aria-selected="true"] {
      border-bottom-color: Highlight;
    }
  }

  .panel {
    position: relative;
  }

  .code {
    min-height: 12rem;
    max-height: 34rem;
    overflow: auto;
  }

  .code.over {
    position: absolute;
    inset: 0;
    min-height: 0;
    max-height: none;
  }

  .code.height {
    visibility: hidden;
  }
</style>
