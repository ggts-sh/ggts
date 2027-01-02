# Agent sandboxes

Local coding agents in React, Svelte, or TypeScript repositories write native `<GGPlot>` components
or `gg()` builder calls; start with [Getting started](/guide/getting-started) and
[llms.txt](/llms.txt). **Sandboxed runtime agents** emit `PortableSpec` JSON to render headless SVG
or mount `<GGPlot spec={...}>` in a host app.

In a sandbox, `ggts check` reports errors as JSON (many with a `fix` object) and `ggts render`
writes SVG to stdout. Both commands run without a browser and without a network.

## Human setup

In an empty directory, save this prompt as `prompt.txt`.

```prompt complete
{{sandboxPrompt}}
```

:::switch Sandbox

### Cloudflare Containers

A Worker launches one container per request with `this.ctx.container`, runs Claude Code, and returns
the SVG. Prerequisites:

- Cloudflare account on the Workers Paid plan and an Anthropic API key
- Bun, Node.js 22.19 or later for Wrangler, and Docker

```install complete
--dev wrangler
```

`Dockerfile`

```dockerfile complete
FROM oven/bun:{{bunVersion}}-slim

RUN bun add --global --trust @anthropic-ai/claude-code

WORKDIR /workspace
RUN bun add --exact @ggts-sh/cli@{{ggtsVersion}} @ggts-sh/skill@{{ggtsVersion}}
RUN mkdir -p .claude/skills
RUN cp -R node_modules/@ggts-sh/skill .claude/skills/ggts

CMD ["sleep", "infinity"]
```

Claude Code loads the skill from `.claude/skills`. See the
[Cloudflare Containers documentation](https://developers.cloudflare.com/containers/) for container
lifecycle, instance sizing, and outbound-intercept details.

`wrangler.jsonc`

```jsonc complete
{
  "name": "chart-agent",
  "main": "src/index.ts",
  "compatibility_date": "2026-12-31",
  "containers": [
    {
      "class_name": "ChartSandbox",
      "scheduling_policy": "durable_object",
      "images": { "agent": { "dockerfile": "./Dockerfile" } }
    }
  ],
  "durable_objects": {
    "bindings": [{ "name": "CHART_SANDBOX", "class_name": "ChartSandbox" }]
  },
  "exports": {
    "ChartSandbox": { "type": "durable-object", "storage": "sqlite" }
  },
  "secrets": { "required": ["ANTHROPIC_API_KEY", "CHART_TOKEN"] }
}
```

`src/index.ts`

```ts complete
import { DurableObject, WorkerEntrypoint } from "cloudflare:workers";

const CA = "/etc/cloudflare/certs/cloudflare-containers-ca.crt";

/** The model API for the container. The key stays here. */
export class ModelApi extends WorkerEntrypoint<Env> {
  fetch(request: Request) {
    if (new URL(request.url).pathname !== "/v1/messages") {
      return new Response("Not allowed", { status: 403 });
    }
    const headers = new Headers(request.headers);
    headers.set("x-api-key", this.env.ANTHROPIC_API_KEY);
    return fetch(new Request(request, { headers }));
  }
}

export class ChartSandbox extends DurableObject<Env> {
  async draw(prompt: string) {
    const container = this.ctx.container!;
    const api = this.ctx.exports.ModelApi;
    const cwd = "/workspace";
    try {
      container.start({
        image: container.images.agent,
        instance: "standard-1",
        enableInternet: false,
      });
      await container.interceptOutboundHttps("api.anthropic.com", api);

      const claude = ["claude", "--print", "--permission-mode", "acceptEdits"];
      const agent = await container.exec(
        [...claude, "--allowedTools", "Read,Write,Bash", "--", prompt],
        {
          cwd,
          stderr: "combined",
          env: {
            ANTHROPIC_API_KEY: "in-the-worker",
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
            NODE_EXTRA_CA_CERTS: CA,
          },
          signal: AbortSignal.timeout(5 * 60_000),
        },
      );
      const answer = await agent.output();
      const file = await container.exec(["cat", "chart.svg"], { cwd });
      const svg = (await file.output()).stdout;
      if (answer.exitCode !== 0 || svg.byteLength === 0) {
        const text = new TextDecoder().decode(answer.stdout);
        return new Response(text, { status: 502 });
      }
      return new Response(svg, { headers: { "content-type": "image/svg+xml" } });
    } finally {
      await container.destroy();
    }
  }
}

export default {
  async fetch(request, env, ctx) {
    const authorization = request.headers.get("authorization");
    if (authorization !== `Bearer ${env.CHART_TOKEN}`) {
      return new Response("Wrong token", { status: 401 });
    }
    const sandbox = ctx.exports.ChartSandbox.getByName(crypto.randomUUID());
    return sandbox.draw(await request.text());
  },
} satisfies ExportedHandler<Env>;
```

`enableInternet: false` and `interceptOutboundHttps` restrict container egress to the Anthropic
`/v1/messages` endpoint, keeping `ANTHROPIC_API_KEY` inside the Worker. `--allowedTools` grants
`Bash` because `bunx ggts render chart.json > chart.svg` uses shell redirection.

Save `ANTHROPIC_API_KEY` and a random `CHART_TOKEN` in `.dev.vars`, and ignore `.dev.vars` in Git.

```sh fragment
ANTHROPIC_API_KEY=<your key>
CHART_TOKEN=<a long random token>
```

```sh complete
bunx wrangler dev
```

In a second terminal, send `prompt.txt` and write the SVG response to `chart.svg`.

```sh complete
. ./.dev.vars
curl --fail-with-body http://localhost:8787 \
  --header "authorization: Bearer $CHART_TOKEN" \
  --data-binary @prompt.txt > chart.svg
```

On agent failure, `curl` reports HTTP 502 and `chart.svg` captures the agent output.

```sh complete
bunx wrangler login
bunx wrangler deploy --secrets-file .dev.vars
```

### Docker

To run the sandboxed agent in Docker without Cloudflare, save the `Dockerfile` from the Cloudflare
Containers tab beside `prompt.txt` and pass the API key at runtime.

```sh complete
export ANTHROPIC_API_KEY=<your key>
docker build --tag chart-agent .
docker run --name chart --env ANTHROPIC_API_KEY chart-agent \
  claude --print --permission-mode acceptEdits \
  --allowedTools "Read,Write,Bash" -- "$(cat prompt.txt)"
docker cp chart:/workspace/chart.svg .
docker rm chart
```

This container holds your API key and can reach the internet; run only trusted prompts.

:::

### Test the image without a model

Save the spec from [step 1](#1-write-the-spec) as `chart.json` and check it inside the container.
The command reports one error.

```sh complete
docker build --tag chart-agent .
docker run --rm --interactive chart-agent bunx ggts check < chart.json
```

### Show the chart in an application

Load agent-generated SVG inside an `<img>` element, where scripts cannot run. For tooltips,
selection, or zoom, return `chart.json`, validate it, call `registerAll()` once, and pass the
normalized spec to `<GGPlot>`.

```tsx fragment
import { GGPlot, normalize, registerAll, validate } from "@ggts-sh/react";

registerAll();

export function AgentChart({ input }: { input: unknown }) {
  const result = validate(input, {});
  if (!result.ok) return null;
  return <GGPlot spec={normalize(result.spec)} />;
}
```

In Svelte, import `GGPlot`, `normalize`, `registerAll`, and `validate` from `@ggts-sh/svelte`, call
`registerAll()` once, and mount `<GGPlot spec={normalize(result.spec)} />`.

`ggts check` runs the render pipeline without testing runtime interactions. Pass
`ggts render --inspect <mode>` (`auto`, `exact`, `x`, `y`, or `xy`) to emit interaction diagnostics
for the host inspect mode.

## Agent loop

Inside `/workspace`, the agent reads `.claude/skills/ggts/SKILL.md`.

### 1. Write the spec

The agent writes `chart.json`. This initial draft contains one error in `aes.x`.

```json complete
{
  "data": {
    "values": [
      { "year": "2023", "sales": 12 },
      { "year": "2024", "sales": 18 },
      { "year": "2025", "sales": 25 }
    ]
  },
  "aes": { "x": "year", "y": { "field": "sales" } },
  "layers": [{ "geom": "col" }],
  "scales": { "x": { "type": "band" } },
  "labs": { "title": "Annual sales", "x": "Year", "y": "Sales" }
}
```

### 2. Check it

```sh complete
bunx ggts check chart.json
```

The command exits with code 3 and writes one JSON object per line to stderr.

```json complete
{
  "kind": "error",
  "code": "invalid-channel-value",
  "path": "/aes/x",
  "message": "Channel \"x\" is the bare string \"year\"; portable specs require the canonical form {\"field\": \"year\"}.",
  "fix": {
    "description": "Use a canonical channel form, e.g. {\"field\": \"column_name\"} to map \"x\" to a data column.",
    "example": { "field": "year" }
  }
}
```

The agent places `fix.example` at `path` (or fixes from `message` when `fix` is absent) and repeats
until exit code 0.

| Exit code | Meaning                                                  |
| --------- | -------------------------------------------------------- |
| 0         | The spec renders                                         |
| 1         | The chart fails to render (for example, a missing field) |
| 2         | An option, a file, or the JSON is invalid                |
| 3         | The spec fails validation                                |

With exit code 0, stderr can contain JSON lines with `"kind": "warning"` or `"kind": "advisory"`
(listed under **Warnings and hints** in [Diagnostics](/guide/errors)). An advisory reports a default
ggts chose or an element the chart omits; `howToOverride`, `suggestion`, or `suggestions` names the
change.

### 3. Render it

```sh complete
bunx ggts render chart.json > chart.svg
```

`ggts render` writes SVG to stdout and diagnostics to stderr.

### 4. Inspect the SVG

The agent reads `chart.svg` and stderr diagnostics, compares the title, axis labels, legend, and
mark count against the prompt, and returns to step 1 if any check fails.

## Reference

- [JSON Schema](/schema/v1.json) of `PortableSpec`
- [Diagnostics](/guide/errors): errors, warnings, and hints
- [CLI options](/reference/cli)
- [Documentation index](/llms.txt) and [all pages in one file](/llms-full.txt)
