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
    <a href={`${base}/schema/v1.json`}><code>/schema/v1.json</code></a>
    (published as <code>@ggts-sh/spec/schema/v1.json</code>) is the JSON Schema
    of a
    <code>PortableSpec</code>. Use it with <code>$schema</code> for editor
    completion, with <code>validate()</code> for runtime checks, or with constrained
    decoding for agents.
  </p>
  <CopyCode language="json" code={SCHEMA_SPEC} />

  <h2 id="editions">Editions</h2>
  <p>
    The edition fixes defaults for built-in themes, the default palette, and the
    default ramp. <code>gg().spec()</code> and <code>normalize()</code> write
    <code>edition: {CURRENT_EDITION}</code> into the spec. Without an edition, a chart
    uses the defaults of the installed version.
  </p>
  <p>
    A later release can add an edition with other defaults, while a spec with
    <code>edition: {CURRENT_EDITION}</code> retains those defaults. If the
    installed version does not recognize an edition, it falls back to its latest
    defaults and emits
    <a href={`${base}/guide/errors#unknown-edition`}
      ><code>unknown-edition</code></a
    >.
  </p>
</article>
