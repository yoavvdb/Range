// Renders caption cards (white heavy Archivo text on a 75% black box, centred) as transparent 1080x1920 PNGs.
// node marketing/instagram/tools/overlay.js <app-url> <out.png> "LINE 1" ["LINE 2"]
const { chromium } = require(process.env.PW || "playwright");
const fs = require("fs");
(async () => {
  const [url, out, ...lines] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(url + "?nogate"); await p.waitForTimeout(1500);
  const data = await p.evaluate(async (lines) => {
    await document.fonts.load("800 100px Archivo");
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920; const x = c.getContext("2d");
    let y = 260;
    for (const l of lines) {
      let px = 100; x.font = `800 ${px}px Archivo`; while (x.measureText(l).width > 900 && px > 40) x.font = `800 ${(px -= 4)}px Archivo`;
      const w = x.measureText(l).width + 72, h = px + 48;
      x.fillStyle = "rgba(0,0,0,.75)"; x.beginPath(); x.roundRect(540 - w / 2, y, w, h, 18); x.fill();
      x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(l, 540, y + h / 2 + px * 0.04);
      y += h + 12;
    }
    return c.toDataURL("image/png").split(",")[1];
  }, lines);
  fs.writeFileSync(out, Buffer.from(data, "base64"));
  await b.close();
})();
