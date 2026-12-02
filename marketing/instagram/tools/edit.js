// Edits rendered stills into a 1080x1920 Reel (video only; make_ep.py adds sound).
// node marketing/instagram/tools/edit.js <timed-edit.json> <out.mp4>
// edit: { fps, seconds, beats:[{t, dur, frames:[jpg...], burst:12, loop:false, push:[s0,s1,cx,cy], shake}],
//         badge:{text,y}, score:{label,y,cx,steps:[{t,v,delta}],until}, pills:[{text,y,cx,px,color,from,to}] }
const { chromium } = require(process.env.PW || "playwright");
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
(async () => {
  const [editFile, out] = process.argv.slice(2);
  const E = JSON.parse(fs.readFileSync(editFile, "utf8"));
  const FPS = E.fps || 30, N = Math.round(FPS * E.seconds);
  const imgs = {}; for (const bt of E.beats) for (const f of bt.frames) imgs[f] = "data:image/jpeg;base64," + fs.readFileSync(f).toString("base64");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edit-"));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(`<html><head><link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap" rel="stylesheet"></head><body style="margin:0"></body></html>`);
  await p.evaluate(async (imgs) => {
    await document.fonts.load("900 80px Archivo"); await document.fonts.load("800 80px Archivo");
    window.IM = {};
    for (const [k, v] of Object.entries(imgs)) { const im = new Image(); im.src = v; await im.decode(); IM[k] = im; }
    window.C = document.createElement("canvas"); C.width = 1080; C.height = 1920; document.body.appendChild(C);
  }, imgs);
  for (let f = 0; f < N; f++) {
    const data = await p.evaluate(({ f, FPS, E }) => {
      const x = C.getContext("2d"), s = f / FPS;
      const COL = { coal: "#0D0B09", bone: "#EDE4D6", amber: "#F6B43A", red: "#E5481A", green: "#3FA862", white: "#FFFFFF" };
      const ease = (k) => { k = Math.max(0, Math.min(1, k)); return 1 - Math.pow(1 - k, 3); };
      const pop = (t0) => { const k = Math.max(0, Math.min(1, (s - t0) / 0.18)); return k >= 1 ? 1 : 0.6 + 0.55 * Math.sin(k * Math.PI * 0.85) ; };
      const bi = E.beats.findIndex((bt) => s >= bt.t && s < bt.t + bt.dur); const bt = E.beats[bi < 0 ? E.beats.length - 1 : bi];
      const ls = s - bt.t;
      // which still: a 12 fps burst plays once (or ping-pongs when loop), then holds the last
      let fi = 0; const n = bt.frames.length;
      if (n > 1) { const k = Math.floor(ls * (bt.burst || 12)); fi = bt.loop ? [...Array(n).keys(), ...[...Array(n).keys()].reverse().slice(1, -1)][k % (2 * n - 2)] : Math.min(n - 1, k); }
      const im = IM[bt.frames[fi]];
      const [s0, s1, cx, cy] = bt.push || [1, 1, 0.5, 0.5]; const z = s0 + (s1 - s0) * ease(ls / bt.dur);
      const hit = (E.score?.steps || []).find((q) => q.delta && s - q.t >= 0 && s - q.t < 0.15);
      const sh = (bt.shake ? Math.sin(s * 60) * bt.shake : 0) + (hit ? Math.sin(s * 140) * 8 : 0);
      x.save(); x.translate(540 + sh, 960); x.scale(z, z); x.translate(-540 - (cx - 0.5) * 1080 * (1 - 1 / z), -960 - (cy - 0.5) * 1920 * (1 - 1 / z));
      x.drawImage(im, 0, 0, 1080, 1920); x.restore();
      const font = (w, px) => (x.font = `${w} ${px}px Archivo`);
      const pill = (o, k = 1) => {
        font(o.w || 900, o.px || 56); const tw = x.measureText(o.text).width, px = o.px || 56, w = tw + px * 1.1;
        x.save(); x.translate(o.cx ?? 440, o.y); x.scale(k, k); x.fillStyle = COL[o.color || "coal"]; x.beginPath(); x.roundRect(-w / 2, -px * 0.8, w, px * 1.6, px * 0.8); x.fill();
        x.fillStyle = o.color === "amber" || o.color === "bone" || o.color === "white" ? COL.coal : "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(o.text, 0, px * 0.06); x.restore();
      };
      if (E.badge) pill({ text: E.badge.text, y: E.badge.y, px: 34, w: 800, color: "coal", cx: E.badge.cx ?? 440 });
      const S = E.score;
      if (S && s < (S.until ?? 1e9)) {
        const st = S.steps.filter((q) => s >= q.t).pop();
        const cx = S.cx ?? 440, k = st.t > 0 ? pop(st.t) : 1, num = `${st.v}/5`;
        x.save(); x.translate(cx, S.y); x.scale(k, k); x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
        font(900, 40); x.lineWidth = 9; x.strokeStyle = COL.coal; const first = S.steps.find((q) => q.delta), lab = S.label0 && (!first || s < first.t) ? S.label0 : S.label;
        x.strokeText(lab, 0, -112); x.fillStyle = "#fff"; x.fillText(lab, 0, -112);
        font(900, 160); x.lineWidth = 18; x.strokeText(num, 0, 0); x.fillStyle = st.v === "5" ? COL.amber : COL.red; x.fillText(num, 0, 0);
        const half = x.measureText(num).width / 2; x.restore();
        if (st.delta && s - st.t < 0.9) { const a = 1 - Math.max(0, (s - st.t - 0.5) / 0.4); x.globalAlpha = a; font(900, 96); x.fillStyle = COL.red;
          x.textAlign = "left"; x.textBaseline = "middle"; x.lineWidth = 10; x.strokeStyle = "#fff"; const yy = S.y - ease((s - st.t) / 0.5) * 40;
          font(900, st.delta.length > 2 ? 72 : 96); const dx = Math.min(cx + half + 24, 840 - x.measureText(st.delta).width); x.strokeText(st.delta, dx, yy); x.fillText(st.delta, dx, yy); x.globalAlpha = 1; }
      }
      if (hit) { x.fillStyle = `rgba(229,72,26,${0.28 * (1 - (s - hit.t) / 0.15)})`; x.fillRect(0, 0, 1080, 1920); }
      for (const o of E.texts || []) if (s >= o.from && s < (o.to ?? 1e9)) { let px = o.px || 90; font(900, px); while (x.measureText(o.text).width > (o.max || 780) && px > 30) font(900, (px -= 4));
        const k = pop(o.from); x.save(); x.translate(o.cx ?? 440, o.y); x.scale(k, k); x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = px * 0.12; x.strokeStyle = COL.coal; x.strokeText(o.text, 0, 0); x.fillStyle = COL[o.color || "white"] || o.color; x.fillText(o.text, 0, 0); x.restore(); }
      for (const o of E.pills || []) if (s >= o.from && s < (o.to ?? 1e9)) pill(o, pop(o.from));
      // a quick white flash on every cut
      for (const q of E.beats) { const d = s - q.t; if (q.t > 0 && d >= 0 && d < 0.07) { x.fillStyle = `rgba(255,255,255,${0.3 * (1 - d / 0.07)})`; x.fillRect(0, 0, 1080, 1920); } }
      return C.toDataURL("image/jpeg", 0.92).split(",")[1];
    }, { f, FPS, E });
    fs.writeFileSync(path.join(dir, `f${String(f).padStart(4, "0")}.jpg`), Buffer.from(data, "base64"));
  }
  await b.close();
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(dir, "f%04d.jpg"),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", out]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("wrote", out);
})();
