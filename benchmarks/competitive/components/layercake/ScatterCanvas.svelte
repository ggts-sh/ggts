<script>
  import { getCanvasContext, getLayerCakeContext } from "layercake";

  const k = getLayerCakeContext();

  // The Canvas layout scales and clears the canvas, then calls this function
  // on mount and whenever a value that it reads from `k` changes.
  getCanvasContext().draw((c) => {
    c.globalAlpha = 0.7;
    for (const d of k.data) {
      c.fillStyle = k.zGet(d);
      c.beginPath();
      c.arc(k.xGet(d), k.yGet(d), 1.5, 0, Math.PI * 2);
      c.fill();
    }
  });
</script>
