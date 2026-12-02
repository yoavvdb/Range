// "Tips" Reel (save-this format), video only; make_story.py adds voice and music. 1080x1920, 30 fps.
// spec.scenes[i]: { say, min, pills:[{text,y,color,px}], texts:[{text,y,px,color}], shots:[{fig,from,mode,yaw,to,big,
//   rings:{x,y,color}, arrows, pills, texts, check}] }   shot.from = fraction of the scene where the shot starts.
// spec.tag: small fixed label at the top. Safe area y 220..1500.
const { chromium } = require(process.env.PW || "playwright");
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
(async () => {
  const [url, specFile, out] = process.argv.slice(2);
  const spec = JSON.parse(fs.readFileSync(specFile, "utf8"));
  const base = path.dirname(path.resolve(specFile));
  const FPS = 30, N = Math.round(FPS * spec.seconds);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tips-"));
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(url + (url.includes("?") ? "&" : "?") + "nogate");
  await p.waitForTimeout(1500);
  const poses = spec.poses ? fs.readFileSync(path.resolve(base, spec.poses), "utf8") : "";
  await p.evaluate(async ({ poses }) => {
    if (poses) (0, eval)(poses);
    document.documentElement.dataset.fig = "gymkit"; FIG3D.start();
    for (let i = 0; i < 100 && !FIG3D.ready; i++) await new Promise((r) => setTimeout(r, 100));
    await document.fonts.load("900 80px Archivo"); await document.fonts.load("800 80px Archivo"); await document.fonts.load("600 40px Archivo");
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920; window.__c = c;
  }, { poses });

  for (let f = 0; f < N; f++) {
    const data = await p.evaluate(({ f, FPS, spec }) => {
      const c = window.__c, x = c.getContext("2d"), s = f / FPS;
      const COL = { coal: "#0D0B09", bone: "#EDE4D6", amber: "#F6B43A", red: "#E5481A", green: "#3FA862", mute: "#5A5148" };
      const cl = (v) => Math.min(1, Math.max(0, v)), ease = (v) => 1 - Math.pow(1 - cl(v), 3), io = (v) => { v = cl(v); return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };
      const T = spec.t, si = T.filter((t) => s >= t).length - 1, sc = spec.scenes[si], ls = s - T[si], dur = (T[si + 1] ?? spec.seconds) - T[si];
      const font = (w, px) => (x.font = `${w} ${px}px Archivo`);
      const fit = (t, w, px, max) => { font(w, px); while (x.measureText(t).width > max && px > 24) font(w, (px -= 2)); return px; };
      const txt = (o, a = 1) => { const px = fit(o.text, o.w || 800, o.px || 60, o.max || 960); x.globalAlpha = a; x.fillStyle = COL[o.color || "coal"] || o.color; x.textAlign = "center"; x.fillText(o.text, 540, o.y); x.globalAlpha = 1; };
      const pill = (o, k = 1) => { const px = fit(o.text, 900, o.px || 64, 900 - (o.px || 64) * 1.2); const w = x.measureText(o.text).width + px * 1.2;
        x.save(); x.translate(o.cx ?? 540, o.y - px * 0.35); x.scale(k, k); x.fillStyle = COL[o.color || "red"]; x.beginPath(); x.roundRect(-w / 2, -px * 0.78, w, px * 1.56, px * 0.78); x.fill();
        x.fillStyle = o.color === "amber" ? "#1B1206" : "#fff"; x.textAlign = "center"; x.fillText(o.text, 0, px * 0.35); x.restore(); };
      const pop = (t0, at) => (s - t0 < 0 ? 0 : !at ? 1 : 0.8 + 0.2 * ease((s - t0) / 0.18));
      x.fillStyle = COL[sc.bg || "bone"]; x.fillRect(0, 0, 1080, 1920);
      const zoom = 1 + 0.035 * cl(ls / dur);
      x.save(); x.translate(540, 1000); x.scale(zoom, zoom); x.translate(-540, -1000);
      // the shot playing now
      const shots = sc.shots, k = shots.filter((sh) => ls >= (sh.from || 0) * dur).length - 1, sh = shots[Math.max(0, k)], st = ls - (sh.from || 0) * dur, sd = ((shots[k + 1]?.from ?? 1) - (sh.from || 0)) * dur;
      let t = sh.mode === "reverse" ? (sh.to ?? 1) * (1 - cl(st / sd)) : sh.mode === "fixed" ? sh.t : sh.mode === "stuck" ? (sh.to ?? 1) + Math.sin(s * 9) * 0.01 : sh.mode === "descend" ? io(st / 1.0) : sh.mode === "hold" ? 1 : 0.5 - 0.5 * Math.cos(st / Math.max(1.2, sd) * Math.PI * 2);
      const yaw = (sh.yaw ?? 0.6) + (sh.orbit || 0) * st + (sh.mode === "stuck" ? Math.sin(s * 70) * 0.03 : 0);
      if (sh.rings) { const R = sh.rings, q = (s * 2.2) % 1, rgb = R.color === "green" ? "63,168,98" : "229,72,26";
        [0, 0.5].forEach((o) => { const r = (R.r ?? 50) + ((q + o) % 1) * (R.grow ?? 150); x.strokeStyle = `rgba(${rgb},${1 - ((q + o) % 1)})`; x.lineWidth = 10; x.beginPath(); x.ellipse(R.x, R.y, r * 1.3, r * 0.45, 0, 0, 7); x.stroke(); }); }
      // a held kettlebell: the handle goes behind the figure (inside the hands), the bell in front
      const kbY = sh.kb ? sh.kb.y : 0, kbR = sh.kb ? sh.kb.size / 2 : 0;
      if (sh.kb) { x.strokeStyle = "#2B2B2E"; x.lineWidth = kbR * 0.28; x.beginPath(); x.arc(sh.kb.x, kbY - kbR * 0.75, kbR * 0.55, Math.PI, 0); x.stroke(); }
      if (sh.grid) { sh.grid.forEach((g, i) => { const cx = 300 + (i % 2) * 400, cy = 610 + Math.floor(i / 2) * 420, gs = 400, a = ease((st - i * 0.08) / 0.2);
          x.globalAlpha = a; x.fillStyle = "rgba(13,11,9,.05)"; x.beginPath(); x.roundRect(cx - 190, cy - 200, 380, 405, 28); x.fill();
          const k = g.scale || 1, G = gs * k, gc = FIG3D.renderTo(g.fig, g.t ?? 1, { zones: [], sides: false, guide: false }, G, G, g.yaw ?? 0.3);
          x.save(); x.beginPath(); x.roundRect(cx - 190, cy - 200, 380, 405, 28); x.clip(); x.drawImage(gc, cx - G / 2, cy - gs / 2 + 20 + gs - G + (g.dy || 0), G, G); x.restore();
          if (g.heel) { const hx = cx + g.heel[0], hy = cy + g.heel[1]; x.strokeStyle = COL.red; x.lineWidth = 6; x.beginPath(); x.ellipse(hx, hy, 26, 10, 0, 0, 7); x.stroke();
            x.fillStyle = COL.red; x.beginPath(); x.moveTo(hx - 34, hy - 50); x.lineTo(hx - 20, hy - 30); x.lineTo(hx - 29, hy - 30); x.lineTo(hx - 29, hy - 14); x.lineTo(hx - 39, hy - 14); x.lineTo(hx - 39, hy - 30); x.lineTo(hx - 48, hy - 30); x.closePath(); x.fill(); }
          pill({ text: String(i + 1), y: cy - 140, color: g.color || "red", px: 56, cx: cx - 130 }, 1);
          if (g.label) { font(800, 36); x.fillStyle = COL.coal; x.textAlign = "left"; x.fillText(g.label, cx - 82, cy - 150); }
          x.globalAlpha = 1; }); }
      if (!sh.grid) {
      x.save();
      if (sh.push) { const P = sh.push, z = 1 + (P.to - 1) * cl(st / sd); x.translate(P.x, P.y); x.scale(z, z); x.translate(-P.x, -P.y); }
      if (sh.tip) { const P = sh.tip, q = io((st - P.at) / (P.dur || 0.4)), a = (P.rev ? 1 - q : q) * P.angle; x.translate(P.x, P.y); x.rotate(a); x.translate(-P.x, -P.y); }
      if (sh.desat) x.filter = "grayscale(1) brightness(1.05)";
      const S = Math.round(1040 * (sh.big ?? 0.96)), fc = FIG3D.renderTo(sh.fig, t, { zones: sh.zones || [], sides: false, guide: false }, S, S, yaw);
      x.drawImage(fc, 540 + (sh.dx || 0) - S / 2, (sh.feet ?? 1430) - S * 0.91, S, S); x.filter = "none";
      if (sh.strain) { const G = sh.strain; x.strokeStyle = COL.red; x.lineWidth = 9; x.lineCap = "round"; const w = Math.sin(s * 25) * 3;
        [[-30, -40, -50, -85], [0, -45, 0, -95], [30, -40, 50, -85]].forEach(([a1, b1, a2, b2]) => { x.beginPath(); x.moveTo(G.x + a1 + w, G.y + b1); x.lineTo(G.x + a2 + w, G.y + b2); x.stroke(); });
        x.fillStyle = "rgba(229,72,26,.35)"; x.beginPath(); x.ellipse(G.x, G.y, 70, 45, 0, 0, 7); x.fill(); }
      x.restore();
      }
      // Kevin's keys: a drawn prop that falls, lies on the floor, skitters away, or is held up
      if (sh.keys) { x.save(); if (sh.push) { const P = sh.push, z = 1 + (P.to - 1) * cl(st / sd); x.translate(P.x, P.y); x.scale(z, z); x.translate(-P.x, -P.y); }
        const K = sh.keys, fl = K.floor ?? 1285; let kx = K.x, ky = fl, rot = 0.4;
        if (K.mode === "fall") { const q = cl(st / 0.35); ky = K.from + (fl - K.from) * q * q - (q >= 1 ? Math.abs(Math.sin(Math.min(1, (st - 0.35) / 0.3) * Math.PI)) * 40 * (1 - cl((st - 0.35) / 0.3)) : 0); rot = 0.4 + st * 6 * (1 - q); }
        if (K.mode === "skitter") { const q = ease((st - (K.at || 0)) / 0.45); kx = K.x + (K.to - K.x) * q; rot = 0.4 + q * 9; }
        if (K.mode === "held") { kx = K.x; ky = K.y + Math.sin(s * 6) * 6; rot = -0.3; }
        x.save(); x.translate(kx, ky); x.rotate(rot); x.scale(K.scale || 1, K.scale || 1); x.lineWidth = 7; x.strokeStyle = "#8A8F96"; x.beginPath(); x.arc(0, 0, 20, 0, 7); x.stroke();
        [[0.3, "#C9A24A"], [-0.5, "#9BA3AD"]].forEach(([a, c]) => { x.save(); x.rotate(a); x.fillStyle = c; x.beginPath(); x.roundRect(14, -9, 26, 18, 5); x.fill(); x.fillRect(38, -4, 44, 8);
          x.fillRect(64, 4, 6, 8); x.fillRect(74, 4, 6, 6); x.restore(); }); x.restore(); x.restore(); }
      if (sh.arrow) { const A = sh.arrow, a = ease((st - 0.15) / 0.3), x2 = A.x1 + (A.x2 - A.x1) * a, y2 = A.y1 + (A.y2 - A.y1) * a, ang = Math.atan2(y2 - A.y1, x2 - A.x1);
          x.strokeStyle = COL.red; x.fillStyle = COL.red; x.lineWidth = 12; x.lineCap = "round"; x.beginPath(); x.moveTo(A.x1, A.y1); x.lineTo(x2, y2); x.stroke();
          if (a > 0.2) { x.beginPath(); x.moveTo(x2 + Math.cos(ang) * 26, y2 + Math.sin(ang) * 26); x.lineTo(x2 + Math.cos(ang + 2.4) * 30, y2 + Math.sin(ang + 2.4) * 30); x.lineTo(x2 + Math.cos(ang - 2.4) * 30, y2 + Math.sin(ang - 2.4) * 30); x.fill(); } }
      if (sh.heelArrow) { const H = sh.heelArrow, b = Math.sin(s * 8) * 8; x.fillStyle = COL.red; x.beginPath(); x.moveTo(H.x, H.y - 70 + b); x.lineTo(H.x + 30, H.y - 28 + b); x.lineTo(H.x + 11, H.y - 28 + b); x.lineTo(H.x + 11, H.y + b); x.lineTo(H.x - 11, H.y + b); x.lineTo(H.x - 11, H.y - 28 + b); x.lineTo(H.x - 30, H.y - 28 + b); x.closePath(); x.fill(); }
      if (sh.kb) { const K = sh.kb, r = kbR; x.fillStyle = "#2B2B2E"; x.beginPath(); x.arc(K.x, kbY + r * 0.15, r, 0, 7); x.fill();
        x.fillStyle = "rgba(255,255,255,.18)"; x.beginPath(); x.arc(K.x - r * 0.35, kbY - r * 0.15, r * 0.25, 0, 7); x.fill(); }
      if (sh.arrows) { const a = ease((st - 0.4) / 0.4); x.strokeStyle = COL.green; x.fillStyle = COL.green; x.lineWidth = 12; x.lineCap = "round";
        [[-1], [1]].forEach(([d]) => { const ang = 0.35, x0 = 540 + (sh.dx || 0) + d * 110, y0 = sh.arrowY ?? 1460, L = 150 * a, x1 = x0 + d * L * Math.cos(ang), y1 = y0 + L * Math.sin(ang) * 0.6;
          x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); const ux = d * Math.cos(ang), uy = Math.sin(ang) * 0.6, n = Math.hypot(ux, uy), px = ux / n, py = uy / n;
          x.beginPath(); x.moveTo(x1 + px * 24, y1 + py * 24); x.lineTo(x1 - py * 20 - px * 6, y1 + px * 20 - py * 6); x.lineTo(x1 + py * 20 - px * 6, y1 - px * 20 - py * 6); x.fill(); }); }
      if (sh.check && st > 0.5) { const a = ease((st - 0.5) / 0.25), cx = 790, cy = 760; x.globalAlpha = a; x.fillStyle = COL.green; x.beginPath(); x.arc(cx, cy, 62, 0, 7); x.fill();
        x.strokeStyle = "#fff"; x.lineWidth = 14; x.lineCap = "round"; x.beginPath(); x.moveTo(cx - 26, cy + 2); x.lineTo(cx - 6, cy + 24); x.lineTo(cx + 30, cy - 22); x.stroke(); x.globalAlpha = 1; }
      x.restore();
      // text on top, not zoomed
      if (spec.timer) { const TT = spec.timer, left = Math.max(0, TT.seconds - s), k2 = left / TT.seconds;
        x.fillStyle = "rgba(13,11,9,.12)"; x.beginPath(); x.roundRect(60, TT.y, 790, 18, 9); x.fill();
        x.fillStyle = left < 3 ? COL.red : COL.amber; x.beginPath(); x.roundRect(60, TT.y, Math.max(18, 790 * k2), 18, 9); x.fill();
        font(800, 72); x.textAlign = "left"; x.fillStyle = sc.bg === "coal" ? COL.bone : COL.coal; x.fillText(String(Math.ceil(left - 1e-6)), 60, TT.y + 92);
        if (TT.tag) { font(800, 34); x.textAlign = "right"; x.fillStyle = sc.bg === "coal" ? COL.bone : COL.mute; x.fillText(TT.tag, 850, TT.y + 76); } }
      if (spec.badge) pill(spec.badge, 1);
      if (spec.tag && !sc.noTag) txt({ text: spec.tag, y: spec.tagY ?? 290, px: 44, w: 800, color: "mute" });
      (sc.texts || []).forEach((o) => { if (o.until != null && ls >= o.until) return; txt(o, o.at ? ease((ls - o.at) / 0.15) : 1); });
      (sh.texts || []).forEach((o) => txt(o, o.at ? ease((st - o.at) / 0.15) : 1));
      (sc.pills || []).forEach((o) => { const t0 = T[si] + (o.at || 0); if (o.until != null && ls >= o.until) return; if (s >= t0) pill(o, pop(t0, o.at)); });
      (sh.pills || []).forEach((o) => { const t0 = T[si] + (sh.from || 0) * dur + (o.at || 0); if (s >= t0) pill(o, pop(t0, o.at)); });
      // an ask that stays on screen the whole Reel (most viewers never reach an end card)
      if (spec.persist) pill(spec.persist, 1);
      // VHS rewind: scanlines, a horizontal tear, and a colour split, for "30 seconds earlier"
      if (sc.vhs) { const img = x.getImageData(0, 0, 1080, 1920); x.globalAlpha = 0.5; x.putImageData(img, 10, 0); x.globalCompositeOperation = "multiply";
        x.fillStyle = "rgba(255,0,60,.25)"; x.fillRect(0, 0, 1080, 1920); x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
        x.fillStyle = "rgba(0,0,0,.12)"; for (let yy = 0; yy < 1920; yy += 6) x.fillRect(0, yy, 1080, 2);
        const band = (f * 37) % 1920; x.fillStyle = "rgba(255,255,255,.25)"; x.fillRect(0, band, 1080, 40);
        font(800, 44); x.fillStyle = "#fff"; x.textAlign = "left"; x.fillText("◀◀ REWIND", 70, 1380); }
      const cut = T.slice(1).map((tt) => s - tt).find((d) => d >= 0 && d < 0.07);
      if (cut != null) { x.fillStyle = `rgba(255,255,255,${0.35 * (1 - cut / 0.07)})`; x.fillRect(0, 0, 1080, 1920); }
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
