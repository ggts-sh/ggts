import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { palmerPenguins } from "@ggts-sh/core/data";
import { aes, gg, guideLegend, scaleColorBrewer } from "@ggts-sh/spec";

registerAll();

const spec = gg(palmerPenguins, aes({ x: "flipperLengthMm", y: "bodyMassG", color: "species" }))
  .geomPoint({ alpha: 0.7 })
  .geomSmooth({ method: "lm", se: false })
  .scales(scaleColorBrewer({ palette: "Dark2", domain: ["Adelie", "Chinstrap", "Gentoo"] }))
  .guides({ color: guideLegend({ position: "bottom" }) })
  .theme("minimal")
  .labs({
    title: "Palmer penguin body mass and flipper length",
    subtitle: "Adults on three Antarctic islands, 2007 to 2009",
    x: "Flipper length (mm)",
    y: "Body mass (g)",
    color: "Species",
  })
  .spec();

console.log(renderToSVGString(spec, { width: 680, height: 430 }));
