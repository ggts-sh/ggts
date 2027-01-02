import {
  GeomPoint,
  GeomSmooth,
  GGPlot,
  GuideLegend,
  Inspect,
  Labs,
  ScaleColorBrewer,
  ThemeMinimal,
} from "@ggts-sh/react";
import { palmerPenguins } from "@ggts-sh/core/data";

export default function Chart() {
  return (
    <GGPlot data={palmerPenguins} aes={{ x: "flipperLengthMm", y: "bodyMassG", color: "species" }}>
      <GeomPoint alpha={0.7} />
      <GeomSmooth method="lm" se={false} />
      <ScaleColorBrewer palette="Dark2" domain={["Adelie", "Chinstrap", "Gentoo"]} />
      <GuideLegend channel="color" position="bottom" />
      <ThemeMinimal />
      <Labs
        title="Palmer penguin body mass and flipper length"
        subtitle="Adults on three Antarctic islands, 2007 to 2009"
        x="Flipper length (mm)"
        y="Body mass (g)"
        color="Species"
      />
      <Inspect mode="xy" pin />
    </GGPlot>
  );
}
