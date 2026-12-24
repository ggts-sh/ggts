/** A time zone that the runtime cannot use gives an error that names the time zone. */
import { describe, expect, it } from "bun:test";

import { runPipeline } from "../src/pipeline/run-pipeline-full.ts";

describe.each(["x", "color", "size", "alpha"])("time zone of the %s scale", (aesthetic) => {
  it("names the time zone in the error", () => {
    const aes = { x: "n", y: "n", [aesthetic]: "date" };
    const spec = {
      data: { columns: { n: [1, 2], date: ["2024-03-01T10:00:00", "2024-03-02T10:00:00"] } },
      aes,
      layers: [{ geom: "point" as const }],
      scales: { [aesthetic]: { timezone: "Not/AZone" } },
    };
    expect(() => runPipeline(spec, { width: 400, height: 300 })).toThrow('timezone "Not/AZone"');
  });
});
