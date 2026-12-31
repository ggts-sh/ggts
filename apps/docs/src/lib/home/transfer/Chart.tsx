import {
  GeomPoint,
  GeomSmooth,
  GGPlot,
  Inspect,
  Labs,
  ScaleColorDiscrete,
  ThemeWsj,
} from "@ggts-sh/react";
import { palmerPenguins } from "@ggts-sh/core/data";

export default function Chart() {
  return (
    <GGPlot
      data={palmerPenguins}
      aes={{ x: "flipperLengthMm", y: "bodyMassG", color: "species" }}
      height={480}
    >
      <GeomPoint alpha={0.7} />
      <GeomSmooth method="lm" se={false} />
      <ScaleColorDiscrete scheme="wsj" />
      <ThemeWsj />
      <Labs
        title="Heavier penguins have longer flippers"
        subtitle="Adults on three Antarctic islands, 2007 to 2009"
        x="Flipper length (mm)"
        y="Body mass (g)"
        color="Species"
      />
      <Inspect mode="xy" />
    </GGPlot>
  );
}
