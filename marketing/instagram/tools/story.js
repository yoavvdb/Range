// "Story" Reel, video only (make_story.py adds voice and music). 1080x1920, 30 fps.
// Layout keeps everything inside Instagram's safe area: y 220..1500.
// node marketing/instagram/tools/story.js <app-url> <spec.json> <out.mp4>
const { chromium } = require(process.env.PW || "playwright");
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
(async () => {
  const [url, specFile, out] = process.argv.slice(2);
  const spec = JSON.parse(fs.readFileSync(specFile, "utf8"));
  const base = path.dirname(path.resolve(specFile));
  const img = (f) => "data:image/png;base64," + fs.readFileSync(path.resolve(base, f)).toString("base64");
  const FPS = 30, SECS = spec.seconds || 12, N = Math.round(FPS * SECS);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "story-"));
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(url + (url.includes("?") ? "&" : "?") + "nogate");
  await p.waitForTimeout(1500);
  const poses = spec.poses ? fs.readFileSync(path.resolve(base, spec.poses), "utf8") : "";
  await p.evaluate(async ({ testImg, scoreImg, poses }) => {
    if (poses) (0, eval)(poses);
    document.documentElement.dataset.fig = "gymkit"; FIG3D.start();
    for (let i = 0; i < 100 && !FIG3D.ready; i++) await new Promise((r) => setTimeout(r, 100));
    await document.fonts.load("800 80px Archivo"); await document.fonts.load("600 40px Archivo");
    const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = s; });
    window.__I = { test: await load(testImg), score: await load(scoreImg) };
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920; window.__c = c;
  }, { testImg: img(spec.test.img), scoreImg: img(spec.score.img), poses });

  for (let f = 0; f < N; f++) {
    const data = await p.evaluate(({ f, FPS, spec }) => {
      const c = window.__c, x = c.getContext("2d"), s = f / FPS, I = window.__I;
      const BONE = "#EDE4D6", COAL = "#0D0B09", AMBER = "#F6B43A", RED = "#E5481A", GOOD = "#3FA862", MUTE = "#8A8072";
      const cl = (v) => Math.min(1, Math.max(0, v)), ease = (v) => 1 - Math.pow(1 - cl(v), 3), io = (v) => { v = cl(v); return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };
      const T = spec.t, scene = T.filter((t) => s >= t).length - 1, ls = s - T[scene], dur = (T[scene + 1] ?? spec.seconds) - T[scene];
      const font = (w, px) => (x.font = `${w} ${px}px Archivo`);
      const txt = (t, y, px, col, w = 800, a = 1) => { x.globalAlpha = a; font(w, px); while (x.measureText(t).width > 940 && px > 30) font(w, (px -= 2)); x.fillStyle = col; x.textAlign = "center"; x.fillText(t, 540, y); x.globalAlpha = 1; };
      const lines = (arr, y, px, col, gap) => { font(800, px); const m = Math.max(...arr.map((l) => x.measureText(l).width)); const q = m > 940 ? 940 / m : 1; arr.forEach((l, i) => txt(l, y + i * gap * q, Math.floor(px * q), col)); };
      const fig = (key, t, zones, yaw, big = 1.3) => { const S = Math.round(1040 * big), fc = FIG3D.renderTo(key, t, { zones, sides: false, guide: false }, S, S, yaw); x.drawImage(fc, 540 - S / 2, 1390 - S * 0.91, S, S); };
      const pill = (t, y, bg, fg, px = 46, cx = 540) => { font(800, px); const w = x.measureText(t).width + px * 1.3; x.fillStyle = bg; x.beginPath(); x.roundRect(cx - w / 2, y - px * 1.1, w, px * 1.55, px * 0.78); x.fill(); x.fillStyle = fg; x.textAlign = "center"; x.fillText(t, cx, y); };
      const phone = (im, src, cx, cy, w, a = 1) => { const [sx, sy, sw, sh] = src, h = w * sh / sw, X = cx - w / 2, Y = cy - h / 2;
        x.globalAlpha = a; x.fillStyle = "#000"; x.beginPath(); x.roundRect(X - 16, Y - 16, w + 32, h + 32, 56); x.fill();
        x.save(); x.beginPath(); x.roundRect(X, Y, w, h, 42); x.clip(); x.drawImage(im, sx, sy, sw, sh, X, Y, w, h); x.restore(); x.globalAlpha = 1; return { X, Y, w, h, k: w / sw }; };
      x.fillStyle = spec.dark.includes(scene) ? COAL : BONE; x.fillRect(0, 0, 1080, 1920);
      const zoom = 1 + 0.04 * cl(ls / dur);
      x.save(); x.translate(540, 900); x.scale(zoom, zoom); x.translate(-540, -900);

      if (scene === 0) { // already stuck in the first frame
        const F = spec.fail;
        lines(spec.hook, 330, 84, COAL, 92);
        const shake = Math.sin(s * 70) * 0.035, k = (s * 2.2) % 1;
        [0, 0.5].forEach((o) => { const r = 60 + ((k + o) % 1) * 170; x.strokeStyle = `rgba(229,72,26,${1 - ((k + o) % 1)})`; x.lineWidth = 11; x.beginPath(); x.arc(F.pain[0], F.pain[1], r, 0, 7); x.stroke(); });
        const beat = dur > 2.6 ? io((s - 1.4) / 0.2) : 0;
        if (beat) { x.translate(F.pain[0], F.pain[1]); x.scale(1 + 0.3 * beat, 1 + 0.3 * beat); x.translate(-F.pain[0], -F.pain[1]); }
        fig(F.fig, F.to + Math.sin(s * 9) * 0.01, F.zones, 0.35 + shake);
        const drop = (dx, dy, ph) => { const q = (s * 0.9 + ph) % 1, X = F.head[0] + dx, Y = F.head[1] + dy + q * 90;
          x.globalAlpha = 1 - q; x.fillStyle = "#5AB4F0"; x.beginPath(); x.moveTo(X, Y - 28); x.quadraticCurveTo(X + 20, Y, X, Y + 13); x.quadraticCurveTo(X - 20, Y, X, Y - 28); x.fill(); x.globalAlpha = 1; };
        drop(105, -20, 0); drop(140, 30, 0.45); drop(-115, 10, 0.75);
        if (s > 0.3) { const sc = 0.8 + 0.2 * ease((s - 0.3) / 0.2); x.save(); x.translate(540, F.pillY); x.rotate(-0.05); x.scale(sc, sc); pill(F.ouch, 0, RED, "#fff", 50, 0); x.restore(); }
      } else if (scene === 1) { // the app's own 4-level check, zoomed so the options read on a phone
        txt(spec.test.caption, 300, 76, BONE, 800, ease((ls - 0.95) / 0.15));
        const Z = io((ls - 0.45) / 0.5), full = [0, 0, 1170, 2532], opt = spec.test.crop;
        const src = full.map((v, i) => v + (opt[i] - v) * Z), w = 600 + (spec.test.w - 600) * Z;
        const P = phone(I.test, src, 540 + 40 * Z, 960, w, ease(ls / 0.25));
        if (Z > 0.95) spec.test.rows.forEach((ry, i) => { const oy = P.Y + (ry - src[1]) * P.k; x.globalAlpha = ease((ls - 0.95) / 0.15); font(800, 64); x.fillStyle = AMBER; x.textAlign = "center"; x.fillText(String(i + 1), P.X - 52, oy + 22); x.globalAlpha = 1; });
        if (ls > 1.05) {
          const oy = P.Y + (spec.test.pick - src[1]) * P.k, hh = 168 * P.k, a = ease((ls - 1.05) / 0.2);
          x.globalAlpha = a; x.strokeStyle = RED; x.lineWidth = 9; x.beginPath(); x.roundRect(P.X + 8, oy - hh / 2, P.w - 16, hh, 26); x.stroke();
          x.globalAlpha = 1; x.save(); x.globalAlpha = a; pill(spec.test.pickLabel, P.Y + P.h + 110, RED, "#fff", 46); x.restore();
        }
      } else if (scene === 2) { // his score
        txt(spec.score.label, 290, 64, BONE);
        const n = Math.round(spec.score.from * ease(ls / 0.7));
        font(800, 210); x.fillStyle = AMBER; x.textAlign = "right"; x.fillText(String(n), 640, 530); font(800, 84); x.fillStyle = MUTE; x.textAlign = "left"; x.fillText("/100", 652, 530);
        const P = phone(I.score, spec.score.crop, 540, 1080, 640, ease(ls / 0.25));
        if (ls > spec.score.at) { const a = ease((ls - spec.score.at) / 0.2), ry = P.Y + (spec.score.row - spec.score.crop[1]) * P.k;
          x.globalAlpha = a; x.strokeStyle = RED; x.lineWidth = 8; x.beginPath(); x.roundRect(P.X + 6, ry - 34, P.w - 12, 68, 18); x.stroke(); x.globalAlpha = 1;
          x.save(); x.globalAlpha = a; pill(spec.score.weak, 680, RED, "#fff", 48); x.restore(); }
      } else if (scene === 3) { // ten minutes a day
        txt(spec.daysTitle, 300, 88, COAL);
        const per = dur / spec.days.length, i = Math.min(spec.days.length - 1, Math.floor(ls / per)), d = spec.days[i], dl = ls - i * per;
        pill(`DAY ${d.day}`, 440, COAL, AMBER);
        fig(d.fig, 0.5 - 0.5 * Math.cos(dl / per * Math.PI * 2), [], d.yaw ?? 0.4, d.big ?? 1.0);
        txt(d.name, 1440, 56, COAL, 700);
      } else { // day 21, same framing as the first frame so the loop runs on
        const W = spec.win;
        pill(`DAY ${W.day}`, 300, GOOD, "#fff");
        const c0 = W.countAt, v = Math.round(W.from + (W.to - W.from) * ease((ls - c0) / 0.7));
        font(800, 110); x.textAlign = "right"; x.fillStyle = COAL; x.fillText(`${W.from} →`, 590, 440); if (ls >= c0) { x.textAlign = "left"; x.fillStyle = GOOD; x.fillText(String(v), 620, 440); }
        txt(spec.disclaimer || "Illustration. Results vary.", 510, 34, "#5A5148", 600);
        fig(W.fig, io(Math.min(1, ls / 1.0)), [], 0.35);
        if (ls > c0 + 0.7) { const sc = 0.8 + 0.2 * ease((ls - c0 - 0.7) / 0.2); x.save(); x.translate(540, 1300); x.scale(sc, sc); pill(W.pill, 0, GOOD, "#fff", 50, 0); x.restore(); }
        const fa = ease((ls - 1.0) / 0.4), G = spec.goal || 1000, F0 = spec.followers || 0;
        txt(`APP DROPS AT ${G.toLocaleString("en-US")} FOLLOWERS`, 1430, 50, COAL, 800, fa);
        if (F0 >= (spec.counterMin ?? 100)) { x.globalAlpha = fa; x.fillStyle = "rgba(13,11,9,.12)"; x.beginPath(); x.roundRect(240, 1446, 600, 22, 11); x.fill();
          x.fillStyle = AMBER; x.beginPath(); x.roundRect(240, 1446, 600 * Math.min(1, F0 / G), 22, 11); x.fill(); x.globalAlpha = 1; }
      }
      x.restore();
      const cut = T.slice(1).map((t) => s - t).find((d) => d >= 0 && d < 0.08);
      if (cut != null) { x.fillStyle = `rgba(255,255,255,${0.4 * (1 - cut / 0.08)})`; x.fillRect(0, 0, 1080, 1920); }
      return c.toDataURL("image/png").split(",")[1];
    }, { f, FPS, spec });
    fs.writeFileSync(path.join(dir, `f${String(f).padStart(4, "0")}.png`), Buffer.from(data, "base64"));
  }
  await b.close();
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(dir, "f%04d.png"),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", out]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("wrote", out);
})();
