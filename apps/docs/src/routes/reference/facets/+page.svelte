<script lang="ts">
  import { base } from "$app/paths";

  import {
    FACET_FIELD,
    FACET_GRID,
    FACET_STRIP,
    FACET_WRAP,
    type FacetOption,
  } from "$lib/catalog/facets";
  import CodeTabs from "$lib/CodeTabs.svelte";
  import ReferencePictogram from "$lib/components/ReferencePictogram.svelte";
  import { FACET_PICTOGRAMS } from "$lib/generated/reference-pictograms/facets";

  const wrap = [
    {
      label: "React and Svelte",
      language: "svelte",
      code: `<GGPlot data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
  <FacetWrap field="vehicleClass" ncol={2} />
</GGPlot>`,
    },
    {
      label: "TypeScript",
      language: "ts",
      code: `gg(cars, aes({ x: "weight", y: "economy" }))
  .geomPoint()
  .facet({ wrap: "vehicleClass", ncol: 2 });`,
    },
    {
      label: "JSON",
      language: "json",
      code: `"facet": { "wrap": { "field": "vehicleClass" }, "ncol": 2 }`,
    },
  ];
  const grid = [
    {
      label: "React and Svelte",
      language: "svelte",
      code: `<FacetGrid rows="year" cols="drive" scales="free_x" space="free_x" />`,
    },
    {
      label: "TypeScript",
      language: "ts",
      code: `.facet({ rows: "year", cols: "drive", scales: "free_x", space: "free_x" })`,
    },
    {
      label: "JSON",
      language: "json",
      code: `"facet": {
  "rows": { "field": "year" },
  "cols": { "field": "drive" },
  "scales": "free_x",
  "space": "free_x"
}`,
    },
  ];
</script>

{#snippet options(rows: readonly FacetOption[], label: string)}
  <div class="table-wrap">
    <table aria-label={label}>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Value</th>
          <th scope="col">Default</th>
          <th scope="col">Effect</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as { name, value, fallback, description } (name)}
          <tr>
            <td><code>{name}</code></td>
            <td><code>{value}</code></td>
            <td
              >{#if fallback}<code>{fallback}</code>{:else}<span
                  class="empty-cell">—</span
                >{/if}</td
            >
            <td>{description}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/snippet}

<article class="prose" aria-labelledby="reference-heading">
  <h1 id="reference-heading">Facets</h1>
  <p>
    A facet splits the rows into panels, one for each value of a field. ggts
    computes the stats and the positions in each panel. The
    <a href={`${base}/guide/facets-coordinates`}>facets guide</a> has examples.
  </p>

  <div class="facet-heading">
    <ReferencePictogram svg={FACET_PICTOGRAMS["wrap"] ?? ""} />
    <h2 id="facet-wrap">FacetWrap</h2>
  </div>
  <CodeTabs tabs={wrap} />
  {@render options(FACET_WRAP, "Props of FacetWrap")}

  <div class="facet-heading">
    <ReferencePictogram svg={FACET_PICTOGRAMS["grid"] ?? ""} />
    <h2 id="facet-grid">FacetGrid</h2>
  </div>
  <CodeTabs tabs={grid} />
  {@render options(FACET_GRID, "Props of FacetGrid")}

  <h2 id="field">Field</h2>
  <p>
    A field is the name of a column, or an object. JSON accepts the object only.
  </p>
  {@render options(FACET_FIELD, "Keys of a field")}

  <h2 id="strip">Strip</h2>
  {@render options(FACET_STRIP, "Keys of a strip")}

  <h2 id="facet">Facet</h2>
  <p>
    <code>Facet</code> takes the keys of the JSON form as props:
    <code>wrap</code>
    and <code>ncol</code>, or <code>rows</code>, <code>cols</code>, and
    <code>space</code>. <code>scales</code> and <code>strip</code> work with both
    forms.
  </p>

  <h2 id="diagnostics">Diagnostics</h2>
  <ul>
    {#each ["facet-form-missing", "facet-form-ambiguous", "facet-ncol-without-wrap", "facet-space-without-grid", "coord-fixed-free-scales", "facet-levels-missing", "facet-levels-unknown", "facet-grid-too-tall"] as code (code)}
      <li><a href={`${base}/guide/errors#${code}`}><code>{code}</code></a></li>
    {/each}
  </ul>
</article>

<style>
  .facet-heading {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    margin: 2.75rem 0 0.75rem;
  }

  .facet-heading h2 {
    margin: 0;
  }

  .empty-cell {
    color: var(--site-muted);
  }
</style>
