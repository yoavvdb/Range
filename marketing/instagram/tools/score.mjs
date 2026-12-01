// Ranks posted Reels by the signals Instagram says matter most (watch time, likes per reach, sends per reach)
// and picks what to make next. Reads data/insights.json (from ig.mjs insights) and data/posts.json (what each
// post was made from). Writes data/report.md: counts and links only, never follower data (RULES.md).
import fs from "node:fs";
import path from "node:path";

const DATA = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "data");
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8")); } catch { return d; } };
const ins = read("insights.json", { posts: [] }), made = read("posts.json", []);
const byId = Object.fromEntries(made.map((p) => [p.media_id, p]));

const rows = ins.posts.filter((p) => p.type === "REELS" && p.reach > 0).map((p) => {
  const src = byId[p.id] || {}, secs = src.seconds || 12;
  const watch = (p.ig_reels_avg_watch_time || 0) / 1000 / secs; // share of the video watched on average
  const r = { ...p, format: src.format || "?", spec: src.spec || "", hook_text: src.hook || p.hook,
    sends: (p.shares || 0) / p.reach * 1000, saves: (p.saved || 0) / p.reach * 1000, likes: (p.likes || 0) / p.reach * 1000,
    comments: (p.comments || 0) / p.reach * 1000, watch };
  // sends weigh most (reach to non-followers), then watch, then saves and likes
  r.score = r.sends * 3 + Math.min(1.5, r.watch) * 40 + r.saves * 1.5 + r.likes * 0.5 + r.comments;
  return r;
}).sort((a, b) => b.score - a.score);

const f1 = (v) => (Math.round(v * 10) / 10).toString();
const lines = [`# Instagram report · ${ins.at || "no data yet"}`, "", `Followers: ${ins.followers ?? "?"} · posts: ${ins.media_count ?? "?"}`, ""];
if (!rows.length) lines.push("No Reels with reach yet.");
else {
  lines.push("| # | Hook | Format | Reach | Sends/1k | Saves/1k | Likes/1k | Watched | Score |", "|---|---|---|---|---|---|---|---|---|");
  rows.forEach((r, i) => lines.push(`| ${i + 1} | [${r.hook_text.replace(/\|/g, "/")}](${r.permalink}) | ${r.format} | ${r.reach} | ${f1(r.sends)} | ${f1(r.saves)} | ${f1(r.likes)} | ${Math.round(r.watch * 100)}% | ${f1(r.score)} |`));
  const fmt = {};
  rows.forEach((r) => { (fmt[r.format] ||= []).push(r.score); });
  const best = Object.entries(fmt).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]).sort((a, b) => b[1] - a[1]);
  lines.push("", "## Next", "",
    `- Make 3 new versions of the top hook: "${rows[0].hook_text}" (same format, new body part or new wording).`,
    `- Best format so far: ${best[0][0]}. Weakest: ${best.at(-1)[0]}; make less of it unless the next one beats the median.`,
    rows.length >= 6 ? `- Drop the bottom third's hooks; do not repeat them.` : "- Too few posts to drop anything yet.");
}
fs.writeFileSync(path.join(DATA, "report.md"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
