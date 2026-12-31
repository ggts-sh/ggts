import React from "react";
import { createRoot } from "react-dom/client";
import { GGPlot, GeomPoint, registerBasicPoints } from "../../dist/lean.js";
registerBasicPoints();
const data = [{ x: 1, y: 2 }, { x: 2, y: 4 }];
createRoot(document.getElementById("app")).render(<GGPlot data={data} aes={{ x: "x", y: "y" }} width={400} height={300}><GeomPoint /></GGPlot>);
