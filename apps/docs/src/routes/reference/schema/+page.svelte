<script lang="ts">
  import { base } from "$app/paths";

  import { CURRENT_EDITION } from "@ggts-sh/spec";

  import { SCHEMA_SPEC } from "$lib/catalog/spec-examples";
  import CopyCode from "$lib/components/CopyCode.svelte";
</script>

<article class="prose" aria-labelledby="reference-heading">
  <h1 id="reference-heading">Schema &amp; editions</h1>

  <h2 id="schema">Schema</h2>
  <p>
    <a href={`${base}/schema/v1.json`}><code>/schema/v1.json</code></a> is the
    JSON Schema of a <code>PortableSpec</code>. With <code>$schema</code> in a spec,
    an editor completes its keys and marks wrong keys and values.
  </p>
  <CopyCode language="json" code={SCHEMA_SPEC} />

  <h2 id="editions">Editions</h2>
  <p>
    The edition of a spec selects the look of each built-in theme, the default
    palette, and the default ramp. <code>gg().spec()</code> and
    <code>normalize()</code> write <code>edition: {CURRENT_EDITION}</code> into the
    spec. Without an edition, a chart has the defaults of the installed version.
  </p>
  <p>
    A later release can add an edition with other defaults, and a spec with
    <code>edition: {CURRENT_EDITION}</code> keeps its look. If the installed
    version does not know an edition, it uses its latest defaults and gives the
    warning
    <a href={`${base}/guide/errors#unknown-edition`}
      ><code>unknown-edition</code></a
    >.
  </p>
</article>
