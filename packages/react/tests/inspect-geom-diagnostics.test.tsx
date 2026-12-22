import { render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { GeomErrorbar, GGPlot, Inspect } from "../src/index.js";

describe("inspect geom diagnostics", () => {
  it("attributes explicit crosshair guides on discrete interval geoms", async () => {
    const ondiagnostic = vi.fn(() => {});
    render(
      <GGPlot
        data={[
          { id: "a", run: "A", y: 1, ymin: 0.5, ymax: 1.5 },
          { id: "b", run: "B", y: 2, ymin: 1.5, ymax: 2.5 },
        ]}
        aes={{ x: "run", y: "y", ymin: "ymin", ymax: "ymax" }}
        width={480}
        height={320}
        ondiagnostic={ondiagnostic}
      >
        <GeomErrorbar />
        <Inspect mode="auto" crosshair="xy" />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(ondiagnostic).toHaveBeenCalledWith(
        expect.objectContaining({
          code: "INTERACTION_INSPECT_AXIS_ON_ERRORBAR",
          prop: "inspect.crosshair",
          actual: "xy",
        }),
      );
    });
  });
});
