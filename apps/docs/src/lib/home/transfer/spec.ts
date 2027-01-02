import type { PortableSpec } from "@ggts-sh/spec";

/** The Spec JSON tab of the homepage: the chart in `chart.json` with its data. */
interface Penguin {
  readonly flipperLengthMm: number;
  readonly bodyMassG: number;
  readonly species: string;
}

const FIELDS = ["flipperLengthMm", "bodyMassG", "species"] as const;

/** Adds the data after the chart, with one line for each column. */
export function withPenguins(chartJson: string, penguins: readonly Penguin[]): string {
  const { data } = JSON.parse(chartJson) as { data: { name: string } };
  const columns = FIELDS.map(
    (field) => `        "${field}": ${JSON.stringify(penguins.map((penguin) => penguin[field]))}`,
  );
  return `${chartJson.slice(0, chartJson.lastIndexOf("\n}"))},
  "datasets": {
    "${data.name}": {
      "columns": {
${columns.join(",\n")}
      }
    }
  }
}
`;
}

export function parseTransferSpec(chartJson: string, penguins: readonly Penguin[]): PortableSpec {
  return JSON.parse(withPenguins(chartJson, penguins)) as PortableSpec;
}
