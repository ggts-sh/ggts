<script>
import { GGPlot, GeomPoint } from "../../dist/index.js";

const data = [{ x: 1, y: 2 }, { x: 2, y: 4 }];
</script>
<GGPlot {data} aes={{ x: "x", y: "y" }} width={400} height={300}><GeomPoint /></GGPlot>
