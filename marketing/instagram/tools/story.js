// "Story" Reel: the Range character hits a problem, tests, trains, improves. 1080x1920, 30 fps, with sound.
// node marketing/instagram/tools/story.js <app-url> <spec.json> <out.mp4>
// spec: { hook, fail:{fig,to,zones,pain:[x,y]}, test:{caption,img}, score:{img,from,label,weak}, days:[{day,fig,name}],
//         win:{day,fig,from,to}, seconds }
const { chromium } = require(process.env.PW || "playwright");
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
(async () => {
  const [url, specFile, out] = process.argv.slice(2);
  const spec = JSON.parse(fs.readFileSync(specFile, "utf8"));
  const base = path.dirname(path.resolve(specFile));
  const img = (f) => "data:image/png;base64," + fs.readFileSync(path.resolve(base, f)).toString("base64");
  const FPS = 30, SECS = spec.seconds || 10, N = FPS * SECS;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "story-"));
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(url + (url.includes("?") ? "&" : "?") + "nogate");
  await p.waitForTimeout(1500);
  await p.evaluate(async ({ testImg, scoreImg }) => {
    document.documentElement.dataset.fig = "gymkit"; FIG3D.start();
    for (let i = 0; i < 100 && !FIG3D.ready; i++) await new Promise((r) => setTimeout(r, 100));
    await document.fonts.load("800 80px Archivo"); await document.fonts.load("600 40px Archivo");
    const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = s; });
    window.__I = { test: await load(testImg), score: await load(scoreImg) };
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920; window.__c = c;
  }, { testImg: img(spec.test.img), scoreImg: img(spec.score.img) });

  for (let f = 0; f < N; f++) {
    const data = await p.evaluate(({ f, FPS, spec }) => {
      const c = window.__c, x = c.getContext("2d"), s = f / FPS, I = window.__I;
      const BONE = "#EDE4D6", COAL = "#0D0B09", AMBER = "#F6B43A", RED = "#E5481A", GOOD = "#5BC27A", INKD = "#1B1206";
      const cl = (v) => Math.min(1, Math.max(0, v)), ease = (v) => 1 - Math.pow(1 - cl(v), 3);
      const T = spec.t; // scene start times
      const scene = s < T[1] ? 0 : s < T[2] ? 1 : s < T[3] ? 2 : s < T[4] ? 3 : 4, ls = s - T[scene];
      const txt = (t, y, size, col, w = 800) => { x.font = `${w} ${size}px Archivo`; x.fillStyle = col; x.textAlign = "center"; x.fillText(t, 540, y); };
      const lines = (arr, y, size, col, gap) => arr.forEach((l, i) => txt(l, y + i * gap, size, col));
      const fig = (key, t, zones, yaw, cx, cy, w, h) => { const fc = FIG3D.renderTo(key, t, { zones, sides: false, guide: false }, w, h, yaw); x.drawImage(fc, cx - w / 2, cy - h / 2, w, h); };
      const phone = (im, cy, scale, a) => { const w = 620 * scale, h = w * im.height / im.width, X = 540 - w / 2, Y = cy - h / 2;
        x.globalAlpha = a; x.fillStyle = "#000"; x.beginPath(); x.roundRect(X - 18, Y - 18, w + 36, h + 36, 64); x.fill();
        x.save(); x.beginPath(); x.roundRect(X, Y, w, h, 48); x.clip(); x.drawImage(im, X, Y, w, h); x.restore(); x.globalAlpha = 1; };
      const pill = (t, y, bg, fg, cx = 540) => { x.font = "800 46px Archivo"; const w = x.measureText(t).width + 60; x.fillStyle = bg; x.beginPath(); x.roundRect(cx - w / 2, y - 52, w, 72, 36); x.fill(); x.fillStyle = fg; x.textAlign = "center"; x.fillText(t, cx, y); };
      const pop = (t0) => 0.85 + 0.15 * ease((ls - t0) / 0.25);

      if (scene === 0) { // the problem
        x.fillStyle = BONE; x.fillRect(0, 0, 1080, 1920);
        lines(spec.hook, 330, 88, COAL, 96);
        const F = spec.fail, down = ease(ls / 1.2) * F.to, stuck = ls > 1.2;
        const shake = stuck ? Math.sin(ls * 70) * 0.04 : 0;
        if (stuck) { const k = (ls - 1.2) * 2.2 % 1; [0, 0.5].forEach((o) => { const r = 60 + ((k + o) % 1) * 160; x.strokeStyle = `rgba(229,72,26,${1 - ((k + o) % 1)})`; x.lineWidth = 10; x.beginPath(); x.arc(F.pain[0], F.pain[1], r, 0, 7); x.stroke(); }); }
        fig(F.fig, down, stuck ? F.zones : [], 0.35 + shake, 540, 1120, 980, 980);
        if (stuck) { x.save(); x.translate(540, 1700); x.rotate(-0.05); pill(F.ouch, 0, RED, "#fff", 0); x.restore(); }
      } else if (scene === 1) { // the test
        x.fillStyle = COAL; x.fillRect(0, 0, 1080, 1920);
        lines(spec.test.caption, 260, 76, BONE, 86);
        const a = ease(ls / 0.35); phone(I.test, 1120 + (1 - a) * 300, 1, a);
      } else if (scene === 2) { // the score
        x.fillStyle = COAL; x.fillRect(0, 0, 1080, 1920);
        txt(spec.score.label, 250, 70, BONE);
        phone(I.score, 1150, 0.95, 1);
        const n = Math.round(spec.score.from * ease(ls / 0.7));
        x.save(); x.translate(540, 760); x.scale(pop(0), pop(0)); x.fillStyle = COAL; x.beginPath(); x.roundRect(-340, -200, 680, 330, 40); x.fill();
        x.font = "800 220px Archivo"; x.fillStyle = AMBER; x.textAlign = "center"; x.fillText(String(n), 0, 50); x.restore();
        if (ls > 0.8) { x.globalAlpha = ease((ls - 0.8) / 0.25); pill(spec.score.weak, 1720, RED, "#fff"); x.globalAlpha = 1; }
      } else if (scene === 3) { // the program, day by day
        x.fillStyle = BONE; x.fillRect(0, 0, 1080, 1920);
        txt(spec.daysTitle, 300, 92, COAL);
        const per = (T[4] - T[3]) / spec.days.length, i = Math.min(spec.days.length - 1, Math.floor(ls / per)), d = spec.days[i], dl = ls - i * per;
        pill(`DAY ${d.day}`, 460, COAL, AMBER);
        fig(d.fig, 0.5 - 0.5 * Math.cos(dl / per * Math.PI * 2), [], 0.4, 540, 1130, 980, 980);
        txt(d.name, 1720, 52, COAL, 700);
      } else { // the win
        x.fillStyle = BONE; x.fillRect(0, 0, 1080, 1920);
        const W = spec.win; pill(`DAY ${W.day}`, 300, GOOD, INKD);
        fig(W.fig, ease(ls / 0.9), [], 0.35, 540, 1050, 980, 980);
        const v = Math.round(W.from + (W.to - W.from) * ease((ls - 0.4) / 0.8));
        x.font = "800 120px Archivo"; x.textAlign = "center"; x.fillStyle = COAL; x.fillText(`${W.from} → `, 450, 1700); x.fillStyle = GOOD; x.fillText(String(v), 760, 1700);
        x.font = "800 36px Archivo"; x.fillStyle = COAL; x.fillText("RANGE.", 540, 1850);
      }
      // a quick white flash on each cut
      const cut = T.slice(1).map((t) => s - t).find((d) => d >= 0 && d < 0.1);
      if (cut != null) { x.fillStyle = `rgba(255,255,255,${0.5 * (1 - cut / 0.1)})`; x.fillRect(0, 0, 1080, 1920); }
      return c.toDataURL("image/png").split(",")[1];
    }, { f, FPS, spec });
    fs.writeFileSync(path.join(dir, `f${String(f).padStart(4, "0")}.png`), Buffer.from(data, "base64"));
  }
  await b.close();
  const wav = path.join(dir, "a.wav");
  execFileSync("python3", ["-I", path.join(__dirname, "sound.py"), wav, String(SECS), JSON.stringify(spec.sfx || {})]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(dir, "f%04d.png"), "-i", wav,
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("wrote", out);
})();
