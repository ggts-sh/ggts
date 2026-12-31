<script>
  import { getCanvasContext, getLayerCakeContext } from "layercake";

  const k = getLayerCakeContext();

  // One polyline for each series. The Canvas layout repaints it (see
  // ScatterCanvas).
  getCanvasContext().draw((c) => {
    const bySeries = new Map();
    for (const d of k.data) {
      let pts = bySeries.get(d.series);
      if (pts === undefined) {
        pts = [];
        bySeries.set(d.series, pts);
      }
      pts.push(d);
    }
    c.lineWidth = 1.5;
    for (const pts of bySeries.values()) {
      c.strokeStyle = pts[0].color;
      c.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const px = k.xGet(pts[i]);
        const py = k.yGet(pts[i]);
        if (i === 0) {
          c.moveTo(px, py);
        } else {
          c.lineTo(px, py);
        }
      }
      c.stroke();
    }
  });
</script>
