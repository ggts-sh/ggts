import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { palmerPenguins } from "@ggts-sh/core/data";
import { aes, gg, scaleColorBrewer } from "@ggts-sh/spec";

registerAll();

const spec = gg(palmerPenguins, aes({ x: "flipperLengthMm", y: "bodyMassG", color: "species" }))
  .geomPoint({ alpha: 0.7 })
  .geomSmooth({ method: "lm", se: false })
  .scales(scaleColorBrewer({ palette: "Dark2", domain: ["Adelie", "Chinstrap", "Gentoo"] }))
  .theme("minimal")
  .labs({
    title: "Heavier penguins have longer flippers",
    subtitle: "Adults on three Antarctic islands, 2007 to 2009",
    x: "Flipper length (mm)",
    y: "Body mass (g)",
    color: "Species",
  })
  .spec();

console.log(renderToSVGString(spec, { width: 640, height: 480 }));
