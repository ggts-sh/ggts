# Agent sandboxes

An agent writes a chart as a JSON spec. `ggts check` returns each error with a fix, and `ggts render`
writes the SVG. Both commands run without a browser and without a network.

## Human setup

You do every step of this section. The agent does not.

:::switch Sandbox

### Cloudflare Sandbox

A Worker starts one container for each request, runs Claude Code in it, and returns the chart. You
need a Cloudflare account on the Workers Paid plan, an Anthropic API key, Bun, and Docker.

Create the project:

```sh complete
mkdir -p chart-agent/src
cd chart-agent
bun add --dev wrangler
```

Save the container image as `Dockerfile`:

```dockerfile complete
FROM oven/bun:{{bunVersion}}-slim

RUN bun add --global --trust @anthropic-ai/claude-code@2.1.358

WORKDIR /workspace
RUN bun add --exact @ggts-sh/cli@{{ggtsVersion}} @ggts-sh/skill@{{ggtsVersion}}
RUN mkdir -p .claude/skills
RUN cp -R node_modules/@ggts-sh/skill .claude/skills/ggts

CMD ["sleep", "infinity"]
```

Claude Code finds the skill in `.claude/skills`. The [Cloudflare guides](https://developers.cloudflare.com/sandbox/coding-agents/)
have the install line, the command, and the model host for Codex, OpenCode, and Pi.

Save the configuration as `wrangler.jsonc`:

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
  "secrets": { "required": ["ANTHROPIC_API_KEY"] }
}
```

Save the Worker as `src/index.ts`:

```ts complete
import { DurableObject, WorkerEntrypoint } from "cloudflare:workers";

const CA = "/etc/cloudflare/certs/cloudflare-containers-ca.crt";

/** Adds the API key to each model request. The container has no key. */
export class ModelApi extends WorkerEntrypoint<Env> {
  fetch(request: Request) {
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
      container.start({ image: container.images.agent, enableInternet: false });
      await container.interceptOutboundHttps("api.anthropic.com", api);

      const claude = ["claude", "--print", "--permission-mode", "acceptEdits"];
      const agent = await container.exec(
        [...claude, "--allowedTools", "Bash(bunx ggts *)", "--", prompt],
        {
          cwd,
          env: { ANTHROPIC_API_KEY: "in-the-worker", NODE_EXTRA_CA_CERTS: CA },
          signal: AbortSignal.timeout(5 * 60_000),
        },
      );
      const answer = await agent.output();

      const file = await container.exec(["cat", "chart.svg"], { cwd });
      const chart = await file.output();
      if (chart.exitCode !== 0) {
        return new Response(answer.stdout, { status: 502 });
      }
      return new Response(chart.stdout, {
        headers: {
          "content-type": "image/svg+xml",
          "content-security-policy": "sandbox",
        },
      });
    } finally {
      await container.destroy();
    }
  }
}

export default {
  async fetch(request, _env, ctx) {
    const sandbox = ctx.exports.ChartSandbox.getByName(crypto.randomUUID());
    return sandbox.draw(await request.text());
  },
} satisfies ExportedHandler<Env>;
```

The container can reach `api.anthropic.com` and no other host. Claude Code can edit files in
`/workspace` and run `bunx ggts`. The `sandbox` policy stops scripts in an SVG that the agent wrote.

Put your key in `.dev.vars`, and keep that file out of Git:

```sh fragment
ANTHROPIC_API_KEY=<your key>
```

Save the [prompt](#agent-loop) as `prompt.txt`. Start the Worker:

```sh complete
bunx wrangler dev
```

Send the prompt from a second terminal:

```sh complete
curl http://localhost:8787 --data-binary @prompt.txt > chart.svg
```

Each request spends model tokens, so add your own sign-in check to `fetch` before you deploy:

```sh complete
bunx wrangler deploy --secrets-file .dev.vars
```

### Local or Docker

To work on your own machine, install the CLI and the skill in your project:

```install complete
--dev --exact @ggts-sh/cli@{{ggtsVersion}} @ggts-sh/skill@{{ggtsVersion}}
```

Claude Code reads skills from `.claude/skills`. Copy the skill there, and again after each upgrade:

```sh complete
mkdir -p .claude/skills
cp -R node_modules/@ggts-sh/skill .claude/skills/ggts
```

For another agent, name `node_modules/@ggts-sh/skill/SKILL.md` in its instructions file.

To run the agent in Docker, save the `Dockerfile` of the Cloudflare Sandbox tab and the
[prompt](#agent-loop) as `prompt.txt`:

```sh complete
docker build --tag chart-agent .
docker run --name chart --env ANTHROPIC_API_KEY chart-agent \
  claude --print --permission-mode acceptEdits \
  --allowedTools "Bash(bunx ggts *)" -- "$(cat prompt.txt)"
docker cp chart:/workspace/chart.svg .
docker rm chart
```

This container holds your API key and can reach the internet.

:::

## Agent loop

The agent does every step of this section. You give it this prompt:

```prompt complete
{{sandboxPrompt}}
```

### 1. Write the spec

The agent reads the skill and writes `chart.json`:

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

The command exits with code 3 and writes one JSON object per line to stderr. In this spec, `x` is a
bare string:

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

The agent puts `fix.example` at `path` and runs the command again until the exit code is 0.

| Exit code | Meaning                         |
| --------- | ------------------------------- |
| 0         | The spec renders                |
| 1         | The renderer failed             |
| 2         | The input or an option is wrong |
| 3         | The spec is not valid           |

Exit code 0 can come with warnings and advisories on stderr. An advisory names a choice that ggts
made, and `howToOverride` says how to change it.

### 3. Render it

```sh complete
bunx ggts render chart.json > chart.svg
```

The SVG goes to stdout. Diagnostics stay on stderr.

### 4. Inspect the SVG

The agent reads `chart.svg` and compares the title, the axis labels, the legend, and the number of
marks with the request. If one is wrong, it goes back to step 1.

### Reference for the agent

- [JSON Schema](/schema/v1.json) of the spec
- [Documentation index](/llms.txt)
- Diagnostics: [errors](/guide/errors) and [advisories](/guide/advisories)
- [CLI options](/reference/cli)
