<script lang="ts">
  /**
   * A list of palettes or ramps with filters, beside a chart of one of them.
   * On a narrow screen the chart opens below the row that the reader selects.
   */
  import { page } from "$app/state";
  import { onDestroy, onMount, tick } from "svelte";
  import { MediaQuery } from "svelte/reactivity";

  import {
    domainNote,
    filterPalettes,
    paletteDetail,
    paletteUsage,
    type PaletteFilters,
    type PaletteRow,
  } from "$lib/catalog/palette-chooser";
  import CopyCode from "$lib/components/CopyCode.svelte";
  import { observeUserIntent } from "$lib/load-on-intent";

  const {
    rows,
    staticChart,
    noun,
  }: {
    rows: readonly PaletteRow[];
    /** SVG text of the chart of the first row, for the time before the chart code loads. */
    staticChart: string;
    noun: "palettes" | "ramps";
  } = $props();

  /** A pointer that rests on a row for this time selects it. */
  const REST_MS = 150;

  const uid = $props.id();
  const narrow = new MediaQuery("(width < 64rem)", false);

  let host = $state<HTMLElement>();
  let Chart = $state<typeof import("./PaletteChart.svelte").default>();

  let query = $state("");
  let minimum = $state(0);
  let colorblindSafe = $state(false);
  let type = $state<PaletteFilters["type"]>("");
  let sort = $state<PaletteFilters["sort"]>("source");
  let reverse = $state(false);
  let paper = $state<"light" | "dark">("light");

  // svelte-ignore state_referenced_locally (the first palette is the default)
  const first = rows[0]!.name;
  let selected = $state(first);
  /** On a narrow screen no chart is open before the reader selects a row. */
  let open = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const ramps = $derived(noun === "ramps");
  const types = $derived([...new Set(rows.flatMap((row) => row.type ?? []))]);
  const visible = $derived(
    filterPalettes(rows, { query, minimum, colorblindSafe, type, sort }),
  );
  const shown = $derived(rows.find(({ name }) => name === selected)!);
  const note = $derived(domainNote(shown.type));
  const hasStaticChart = $derived(
    shown.name === first && !reverse && paper === "light",
  );

  /** Each movement starts the time again. A page that scrolls below the pointer does not. */
  function movePointer(event: PointerEvent, name: string): void {
    if (event.movementX === 0 && event.movementY === 0) return;
    clearTimeout(timer);
    if (event.pointerType === "touch" || narrow.current) return;
    timer = setTimeout(() => {
      selected = name;
    }, REST_MS);
  }

  /** Another chart can close above the row, so the page scrolls to keep the row in place. */
  async function select(name: string, input: HTMLElement): Promise<void> {
    clearTimeout(timer);
    const { top } = input.getBoundingClientRect();
    selected = name;
    open = true;
    if (!narrow.current) return;
    await tick();
    window.scrollBy({
      top: input.getBoundingClientRect().top - top,
      behavior: "instant",
    });
  }

  function loadChart(): void {
    void import("./PaletteChart.svelte").then((module) => {
      Chart = module.default;
    });
  }

  // The address can select a palette, for example `?scheme=viridis`.
  $effect(() => {
    const name = page.url.searchParams.get("scheme");
    if (name === null || !rows.some((row) => row.name === name)) return;
    selected = name;
    open = true;
    loadChart();
    void tick().then(() => {
      document
        .querySelector(`#${CSS.escape(`${uid}-${name}`)}`)
        ?.scrollIntoView({ block: narrow.current ? "start" : "end" });
    });
  });

  onMount(() => (host ? observeUserIntent(host, loadChart) : undefined));
  onDestroy(() => {
    clearTimeout(timer);
  });
</script>

{#snippet preview()}
  <section class="preview" aria-label="Preview">
    {#if !narrow.current}
      <h2>{shown.label}</h2>
      <p>{paletteDetail(shown)}</p>
    {/if}
    <div class="chart">
      {#if Chart !== undefined}
        <Chart row={shown} {reverse} {paper} />
      {:else if hasStaticChart}
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG text from renderToSVGString -->
        {@html staticChart}
      {/if}
    </div>
    <div class="settings">
      <label class="check">
        <input type="checkbox" bind:checked={reverse} />
        Reverse
      </label>
      <label class="check">
        <input
          type="checkbox"
          checked={paper === "dark"}
          onchange={(event) => {
            paper = event.currentTarget.checked ? "dark" : "light";
          }}
        />
        Dark paper
      </label>
    </div>
    <CopyCode language="svelte" code={paletteUsage(shown, reverse)} />
    {#if note !== undefined}
      <p class="note">{note}</p>
    {/if}
  </section>
{/snippet}

<div class="chooser" bind:this={host}>
  <div>
    <div class="filters">
      <div class="search">
        <label for={`${uid}-search`}>Search</label>
        <input id={`${uid}-search`} type="search" bind:value={query} />
      </div>
      {#if ramps}
        <div>
          <label for={`${uid}-type`}>Type</label>
          <select id={`${uid}-type`} bind:value={type}>
            <option value="">All types</option>
            {#each types as option (option)}
              <option>{option}</option>
            {/each}
          </select>
        </div>
      {:else}
        <div>
          <label for={`${uid}-minimum`}>Colors</label>
          <select id={`${uid}-minimum`} bind:value={minimum}>
            <option value={0}>Any number</option>
            {#each [5, 8, 10, 12] as count (count)}
              <option value={count}>{count} or more</option>
            {/each}
          </select>
        </div>
      {/if}
      <div>
        <label for={`${uid}-sort`}>Sort by</label>
        <select id={`${uid}-sort`} bind:value={sort}>
          <option value="source">Source</option>
          <option value="name">Name</option>
          {#if !ramps}
            <option value="colors">Number of colors</option>
          {/if}
        </select>
      </div>
      {#if !ramps}
        <label class="check">
          <input type="checkbox" bind:checked={colorblindSafe} />
          Colorblind-safe
        </label>
      {/if}
    </div>

    <p class="count" role="status">
      {visible.length === rows.length
        ? ""
        : `${String(visible.length)} of `}{rows.length}
      {noun}
    </p>
    <p class="visually-hidden" role="status">
      Preview: {shown.label}, {paletteDetail(shown)}
    </p>

    <fieldset>
      <legend class="visually-hidden">
        {ramps ? "Ramps" : "Palettes"}
      </legend>
      <ul onpointerleave={() => clearTimeout(timer)}>
        {#each visible as row (row.name)}
          <li>
            <label
              id={`${uid}-${row.name}`}
              class="row"
              onpointermove={(event) => movePointer(event, row.name)}
            >
              <input
                type="radio"
                name={`${uid}-palette`}
                value={row.name}
                checked={row.name === selected}
                onclick={(event) => select(row.name, event.currentTarget)}
              />
              <span class="name">{row.label}</span>
              <span class="detail">{paletteDetail(row)}</span>
              <span class="strip" aria-hidden="true">
                {#if !ramps}
                  {#each reverse ? row.colors.toReversed() : row.colors as color, index (index)}
                    <span style:background={color} title={color}></span>
                  {/each}
                {:else}
                  <span
                    style:background={`linear-gradient(to ${reverse ? "left" : "right"}, ${row.colors.join(", ")})`}
                  ></span>
                {/if}
              </span>
            </label>
            {#if narrow.current && open && row.name === selected}
              {@render preview()}
            {/if}
          </li>
        {/each}
      </ul>
    </fieldset>
  </div>

  {#if !narrow.current}
    <aside>
      {@render preview()}
    </aside>
  {/if}
</div>

<style>
  .chooser {
    display: grid;
    grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
    gap: 2.5rem;
    align-items: start;
  }

  .filters {
    display: grid;
    grid-template-columns: minmax(0, 1fr) repeat(2, minmax(0, 11rem));
    gap: 0.75rem 1rem;
  }

  .filters label:not(.check) {
    display: block;
    margin-bottom: 0.35rem;
    font-size: 0.82rem;
    font-weight: 600;
  }

  input[type="search"],
  select {
    width: 100%;
    min-height: 44px;
    box-sizing: border-box;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--site-control-line);
    border-radius: var(--site-radius);
    background: var(--site-card);
    color: var(--site-ink);
    font: 400 1rem/1.3 var(--site-font);
  }

  .check {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
    font-size: 0.9rem;
  }

  input[type="checkbox"],
  input[type="radio"] {
    width: 1.05rem;
    height: 1.05rem;
    margin: 0;
    accent-color: var(--site-accent);
  }

  .count {
    margin: 0.75rem 0;
    color: var(--site-muted);
    font-size: 0.85rem;
  }

  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  ul {
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--site-line);
    list-style: none;
  }

  li {
    border-bottom: 1px solid var(--site-line);
  }

  .row {
    scroll-margin: calc(var(--site-header-height) + 1rem) 0 1rem;
    display: grid;
    min-height: 3.25rem;
    grid-template-columns: auto minmax(0, 13rem) minmax(0, 1fr);
    grid-template-rows: auto auto;
    align-items: center;
    column-gap: 0.9rem;
    padding: 0.45rem 0.6rem;
    cursor: pointer;
  }

  .row:hover,
  .row:has(input:checked) {
    background: var(--site-wash);
  }

  .row input {
    grid-row: 1 / 3;
  }

  .name {
    font-size: 0.95rem;
    font-weight: 500;
    line-height: 1.3;
  }

  .detail {
    grid-row: 2;
    grid-column: 2;
    color: var(--site-muted);
    font-size: 0.8rem;
    line-height: 1.3;
  }

  .strip {
    display: flex;
    height: 1.5rem;
    grid-row: 1 / 3;
    grid-column: 3;
    overflow: hidden;
    border-radius: 3px;
  }

  .strip span {
    flex: 1;
  }

  aside {
    position: sticky;
    top: calc(var(--site-header-height) + 1rem);
    max-height: calc(100dvh - var(--site-header-height) - 2rem);
    overflow: auto;
  }

  .preview {
    padding: 1rem;
    border: 1px solid var(--site-line);
    border-radius: var(--site-card-radius);
    background: var(--site-card);
  }

  .preview h2 {
    margin: 0;
    font-size: 1.2rem;
  }

  .preview p {
    margin: 0.15rem 0 0.75rem;
    color: var(--site-muted);
    font-size: 0.88rem;
  }

  .preview .note {
    margin: 0.5rem 0 0;
  }

  .chart {
    height: 400px;
    overflow: hidden;
    border-radius: 4px;
  }

  .chart :global(svg) {
    display: block;
    max-width: 100%;
  }

  .settings {
    display: flex;
    gap: 1.5rem;
    margin-top: 0.5rem;
  }

  .preview :global(.code-block) {
    margin: 0.5rem 0 0;
  }

  @media (width < 64rem) {
    .chooser {
      grid-template-columns: minmax(0, 1fr);
    }

    /* The HTML of the server has the chart beside the list. */
    aside {
      display: none;
    }

    .preview {
      margin: 0 0 0.75rem;
      padding: 0.75rem;
    }
  }

  @media (width < 42rem) {
    .filters {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .search {
      grid-column: 1 / -1;
    }

    .row {
      grid-template-columns: auto minmax(0, 9rem) minmax(0, 1fr);
    }
  }

  @media (forced-colors: active) {
    .strip {
      forced-color-adjust: none;
    }
  }
</style>
