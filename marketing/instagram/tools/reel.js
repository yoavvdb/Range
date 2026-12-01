// Renders a "test yourself" Reel (1080x1920, 30 fps) from the app's 3D figure.
// Usage: node marketing/instagram/tools/reel.js <app-url> <spec.json> <out.mp4>
// spec: { fig, hook, sub, levels:[4 strings, worst first], cta, seconds?, yaw? }
const { chromium } = require(process.env.PW || "playwright");
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
(async () => {
  const [url, specFile, out] = process.argv.slice(2);
  const spec = JSON.parse(fs.readFileSync(specFile, "utf8"));
  const FPS = 30, SECS = spec.seconds || 12, N = FPS * SECS;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "reel-"));
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(url + (url.includes("?") ? "&" : "?") + "nogate");
  await p.waitForTimeout(1500);
  await p.evaluate(async () => {
    document.documentElement.dataset.fig = "gymkit"; FIG3D.start();
    for (let i = 0; i < 100 && !FIG3D.ready; i++) await new Promise((r) => setTimeout(r, 100));
    await document.fonts.load('800 80px Archivo'); await document.fonts.load('500 40px Archivo');
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920; window.__c = c;
  });
  for (let f = 0; f < N; f++) {
    const data = await p.evaluate(({ f, FPS, spec }) => {
      const c = window.__c, x = c.getContext("2d"), s = f / FPS;
      const BG = "#0D0B09", INK = "#EDE4D6", AMBER = "#F6B43A", RED = "#E5481A", MUTED = "#A89C8C";
      const ease = (v) => 1 - Math.pow(1 - Math.min(1, Math.max(0, v)), 3);
      const wrap = (txt, maxW) => { const w = txt.split(" "), lines = []; let l = ""; for (const word of w) { const t = l ? l + " " + word : word; if (x.measureText(t).width > maxW && l) { lines.push(l); l = word; } else l = t; } lines.push(l); return lines; };
      x.fillStyle = BG; x.fillRect(0, 0, 1080, 1920);
      // hook (top, below Instagram's header)
      const hin = ease(s / 0.4);
      x.globalAlpha = hin; x.fillStyle = INK; x.textAlign = "center";
      x.font = "800 84px Archivo"; let y = 300;
      wrap(spec.hook.toUpperCase(), 940).forEach((l) => { x.fillText(l, 540, y); y += 92; });
      if (spec.sub) { x.font = "500 40px Archivo"; x.fillStyle = AMBER; y += 6; wrap(spec.sub, 900).forEach((l) => { x.fillText(l, 540, y); y += 50; }); }
      x.globalAlpha = 1;
      // the figure on the app's red card
      const cy = 640, ch = 620, cw = 940;
      x.fillStyle = RED; x.beginPath(); x.roundRect(70, cy, cw, ch, 48); x.fill();
      x.save(); x.beginPath(); x.roundRect(70, cy, cw, ch, 48); x.clip(); x.strokeStyle = "rgba(0,0,0,.18)"; x.lineWidth = 3; [150, 240].forEach((r) => { x.beginPath(); x.arc(540, cy + ch / 2 + 20, r * 1.6, 0, 7); x.stroke(); }); x.restore();
      const per = spec.period || 4, t = 0.5 - 0.5 * Math.cos((2 * Math.PI * s) / per), yaw = (spec.yaw ?? 0.45) * Math.sin((2 * Math.PI * s) / 12);
      const fc = FIG3D.renderTo(spec.fig, t, { zones: [], sides: false, guide: false }, 900, 600, yaw);
      x.drawImage(fc, 90, cy + 10, 900, 600);
      // the four levels, one after another
      const L = spec.levels, t0 = 1.6, gap = 1.3; y = 1340;
      L.forEach((lv, i) => {
        const a = ease((s - (t0 + i * gap)) / 0.35); if (a <= 0) { y += 92; return; }
        x.globalAlpha = a; const dx = (1 - a) * 40;
        x.fillStyle = i === 3 ? AMBER : "#26221D"; x.beginPath(); x.roundRect(90 + dx, y - 50, 70, 70, 18); x.fill();
        x.fillStyle = i === 3 ? "#1B1206" : INK; x.font = "800 44px Archivo"; x.textAlign = "center"; x.fillText(String(i + 1), 125 + dx, y);
        x.textAlign = "left"; x.fillStyle = INK; x.font = "600 42px Archivo"; x.fillText(lv, 184 + dx, y - 2);
        x.globalAlpha = 1; y += 92;
      });
      // call to action
      const ca = ease((s - (t0 + 4 * gap + 0.4)) / 0.4);
      if (ca > 0) { x.globalAlpha = ca; x.textAlign = "center"; x.fillStyle = AMBER; x.font = "800 50px Archivo"; x.fillText(spec.cta || "Comment your number", 540, 1745);
        x.fillStyle = MUTED; x.font = "500 34px Archivo"; x.fillText("Free 2-min mobility test · link in bio", 540, 1800); x.globalAlpha = 1; }
      x.fillStyle = INK; x.font = "800 30px Archivo"; x.textAlign = "center"; x.fillText("RANGE.", 540, 1880);
      return c.toDataURL("image/png").split(",")[1];
    }, { f, FPS, spec });
    fs.writeFileSync(path.join(dir, `f${String(f).padStart(4, "0")}.png`), Buffer.from(data, "base64"));
  }
  await b.close();
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(dir, "f%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", out]);
  fs.copyFileSync(path.join(dir, `f${String(Math.round(N * 0.8)).padStart(4, "0")}.png`), out.replace(/\.mp4$/, "-cover.png"));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("wrote", out);
})();
