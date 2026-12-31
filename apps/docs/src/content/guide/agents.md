# Agent sandboxes

An agent writes a chart as a JSON spec. `ggts check` returns the errors as JSON, many with a fix, and
`ggts render` writes the SVG. Both commands run without a browser and without a network.

## Human setup

You do every step of this section. In an empty folder, save the prompt for the agent as `prompt.txt`:

```prompt complete
{{sandboxPrompt}}
```

:::switch Sandbox

### Cloudflare Sandbox

A Worker starts one container for each request, runs Claude Code in it, and returns the chart. You
need:

- a Cloudflare account on the Workers Paid plan, and an Anthropic API key
- Bun, Node.js 22.19 or later for Wrangler, and Docker

Install Wrangler:

```sh complete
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

Claude Code finds the skill in `.claude/skills`. Codex, OpenCode, and Pi need another install line,
another command, and another `ModelApi` class. Cloudflare has a
[guide for each agent](https://developers.cloudflare.com/sandbox/coding-agents/).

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
  "secrets": { "required": ["ANTHROPIC_API_KEY", "CHART_TOKEN"] }
}
```

Save the Worker as `src/index.ts`:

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
        [...claude, "--allowedTools", "Bash(bunx ggts *)", "--", prompt],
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

Code in the container can call the messages endpoint of the Anthropic API and no other address. The
API key stays in the Worker.

Save your key and a long random token as `.dev.vars`, and add `.dev.vars` to `.gitignore`:

```sh fragment
ANTHROPIC_API_KEY=<your key>
CHART_TOKEN=<a long random token>
```

Start the Worker:

```sh complete
bunx wrangler dev
```

In a second terminal, send the prompt, then open `chart.svg`:

```sh complete
. ./.dev.vars
curl --fail-with-body http://localhost:8787 \
  --header "authorization: Bearer $CHART_TOKEN" \
  --data-binary @prompt.txt > chart.svg
```

If the agent fails, `curl` reports status 502 and the file holds the output of the agent.

Deploy the Worker and its two secrets:

```sh complete
bunx wrangler login
bunx wrangler deploy --secrets-file .dev.vars
```

### Local or Docker

To work in a project on your machine, install the CLI and the skill:

```install complete
--dev --exact @ggts-sh/cli@{{ggtsVersion}} @ggts-sh/skill@{{ggtsVersion}}
```

Copy the skill to the folder that Claude Code reads, and copy it again after each upgrade:

```sh complete
mkdir -p .claude/skills/ggts
cp -R node_modules/@ggts-sh/skill/. .claude/skills/ggts
```

For another agent, name `node_modules/@ggts-sh/skill/SKILL.md` in its instructions file. Then start
the agent with the prompt. The prompt uses `bunx`; without Bun, write `npx`.

```sh complete
claude "$(cat prompt.txt)"
```

To run the agent in Docker instead, save the `Dockerfile` of the Cloudflare Sandbox tab beside
`prompt.txt`, and run:

```sh complete
export ANTHROPIC_API_KEY=<your key>
docker build --tag chart-agent .
docker run --name chart --env ANTHROPIC_API_KEY chart-agent \
  claude --print --permission-mode acceptEdits \
  --allowedTools "Bash(bunx ggts *)" -- "$(cat prompt.txt)"
docker cp chart:/workspace/chart.svg .
docker rm chart
```

This container holds your API key and can reach the internet. Run only prompts that you trust.

:::

### Test the image without a model

Save the spec of [step 1](#1-write-the-spec) as `chart.json` and check it in the container. The
command reports one error:

```sh complete
docker build --tag chart-agent .
docker run --rm --interactive chart-agent bunx ggts check < chart.json
```

### Show the chart in an application

An agent wrote the SVG, so load it in an `<img>` element, where scripts do not run. For tooltips and
selection, return `chart.json` in place of `chart.svg` and pass it to
[`<GGPlot spec={spec}>`](/guide/getting-started#check-a-spec). `ggts check` does not test interactions.

## Agent loop

The agent does every step of this section, in the folder that holds the skill.

### 1. Write the spec

The agent reads the skill and writes `chart.json`. This first version has one error, in `aes.x`:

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

The command exits with code 3 and writes one JSON object per line to stderr:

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

The agent puts `fix.example` at `path`. If an error has no `fix`, the agent corrects the spec from
`message`. It runs the command again until the exit code is 0.

| Exit code | Meaning                                                    |
| --------- | ---------------------------------------------------------- |
| 0         | The spec renders                                           |
| 1         | The chart failed to render, for example on a missing field |
| 2         | The file is not JSON, or an option is wrong                |
| 3         | The spec is not valid                                      |

With exit code 0, stderr can hold warnings and advisories. An advisory names a choice that ggts made
or a part that the chart lacks. `howToOverride` or `suggestion` holds the change.

### 3. Render it

```sh complete
bunx ggts render chart.json > chart.svg
```

The SVG goes to stdout. Diagnostics stay on stderr.

### 4. Inspect the SVG

The agent reads `chart.svg` and the warnings. It compares the title, the axis labels, the legend, and
the number of marks with the request. If one is wrong, it goes back to step 1.

## Reference

- [JSON Schema](/schema/v1.json) of the spec
- Diagnostics: [errors](/guide/errors) and [advisories](/guide/advisories)
- [CLI options](/reference/cli)
- For agents: the [documentation index](/llms.txt) and [all pages in one file](/llms-full.txt)
