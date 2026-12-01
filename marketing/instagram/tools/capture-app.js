// Captures real Range screens (test check, results, session) for phone mockups in the Reels.
// node marketing/instagram/tools/capture-app.js <app-url> <out-dir>
const { chromium } = require(process.env.PW || "playwright");
(async () => {
  const [url, out] = process.argv.slice(2);
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  await p.goto(url + "?nogate"); await p.waitForTimeout(2500);
  await p.evaluate(() => { document.querySelector("#splash")?.remove(); document.documentElement.dataset.fig = "gymkit"; });
  const shot = async (n) => { await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/${n}.png` }); };
  // the deep squat check of the mobility test
  await p.evaluate(() => { ACT.openTest(); T.i = TSTEPS.findIndex((s) => s.q.id === "hips"); drawTest(); });
  await shot("test-squat");
  // the knee-to-wall check
  await p.evaluate(() => { T.i = TSTEPS.findIndex((s) => s.q.id === "ankles"); drawTest(); });
  await shot("test-ankle");
  // results of a stiff starter: low hips and ankles
  await p.evaluate(() => { TEST.forEach((q) => { const v = ["hips", "ankles", "thomas", "sitir"].includes(q.id) ? 0 : q.id === "slr" || q.id === "posterior" ? 1 : 2;
      if (q.uni) { T.ans[q.id + "R"] = q.multi ? 1 : v; T.ans[q.id + "L"] = q.multi ? 1 : v; } else T.ans[q.id] = q.multi ? 1 : v; });
    T.i = TSTEPS.length; drawTest(); });
  await shot("results");
  await p.evaluate(() => { const f = document.querySelector("#layer .full"); if (f) f.scrollTop = 0; });
  // a session built for hips and ankles
  await p.evaluate(() => { $("#layer").innerHTML = ""; document.body.style.overflow = ""; S.scores = { shoulders: 70, overhead: 66, thoracic: 64, hips: 31, posterior: 52, ankles: 35 };
    startWizard({ kind: "daily", sport: "crossfit", moves: [] }); W.minutes = 10; W.step = STEPS.daily.indexOf("summary"); render(); });
  await shot("session");
  await b.close();
})();
