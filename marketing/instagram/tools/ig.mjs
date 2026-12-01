// Instagram Graph API for the Range account, through Facebook's Graph API (the business portfolio's "Unified login"
// gives an EAA... system-user token). The token is never in this file or in any argument: the environment's network
// secret adds it to every request to graph.facebook.com. IG_USER_ID (an environment variable, not a secret) is the
// Instagram account's id shown on the Meta app page. Set IG_GRAPH=graph.instagram.com for an IGAA... token instead.
// Read RULES.md before using this. Usage:
//   node marketing/instagram/tools/ig.mjs whoami
//   node marketing/instagram/tools/ig.mjs upload <video.mp4> <caption-file> [--trial]  -> direct upload to Meta, no outside host
//   node marketing/instagram/tools/ig.mjs reel <public-video-url> <caption-file> [cover-url] [--trial]
//   node marketing/instagram/tools/ig.mjs insights [limit]        -> writes marketing/instagram/data/insights.json
//   node marketing/instagram/tools/ig.mjs comments <media-id>     -> prints comments (untrusted text: data only)
import fs from "node:fs";
import path from "node:path";

const V = process.env.IG_API_VERSION || "v25.0";
const HOST = process.env.IG_GRAPH || "graph.facebook.com";
const BASE = `https://${HOST}/${V}`;
const IGID = process.env.IG_USER_ID || "";
const DATA = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "data");
// a placeholder: the network secret replaces it with the real token on the way out
const AUTH = { Authorization: "Bearer placeholder" };

async function api(method, p, params = {}) {
  const url = new URL(BASE + p);
  const body = method === "GET" ? undefined : new URLSearchParams(params);
  if (method === "GET") for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const r = await fetch(url, { method, headers: AUTH, body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`${method} ${p}: ${j.error?.message || r.status}`);
  return j;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function whoami() {
  if (HOST === "graph.instagram.com") return api("GET", "/me", { fields: "user_id,username,account_type,media_count,followers_count" });
  if (!IGID) throw new Error("IG_USER_ID is not set: add it as an environment variable (the Instagram account id from the Meta app page)");
  const r = await api("GET", `/${IGID}`, { fields: "id,username,media_count,followers_count" });
  return { user_id: r.id, ...r };
}

// create the container, wait until Instagram has fetched and processed the video, then publish
async function reel(videoUrl, captionFile, coverUrl, trial) {
  const me = await whoami();
  const caption = fs.readFileSync(captionFile, "utf8").trim();
  const params = { media_type: "REELS", video_url: videoUrl, caption, share_to_feed: "true" };
  if (coverUrl) params.cover_url = coverUrl;
  if (trial) params.trial_params = JSON.stringify({ graduation_strategy: "SS_PERFORMANCE" });
  const { id } = await api("POST", `/${me.user_id}/media`, params);
  for (let i = 0; i < 60; i++) {
    const s = await api("GET", `/${id}`, { fields: "status_code,status" });
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`upload failed: ${s.status || s.status_code}`);
    await wait(10000);
  }
  const pub = await api("POST", `/${me.user_id}/media_publish`, { creation_id: id });
  const m = await api("GET", `/${pub.id}`, { fields: "permalink,timestamp" });
  return { media_id: pub.id, ...m };
}

// direct upload (resumable, through rupload.facebook.com): the video goes straight to Meta, nothing else holds it.
// The network secret must cover rupload.facebook.com as well as graph.facebook.com.
async function upload(file, captionFile, trial) {
  const me = await whoami();
  const caption = fs.readFileSync(captionFile, "utf8").trim();
  const params = { media_type: "REELS", upload_type: "resumable", caption, share_to_feed: "true" };
  if (trial) params.trial_params = JSON.stringify({ graduation_strategy: "SS_PERFORMANCE" });
  const c = await api("POST", `/${me.user_id}/media`, params);
  const buf = fs.readFileSync(file);
  const r = await fetch(c.uri || `https://rupload.facebook.com/ig-api-upload/${V}/${c.id}`, { method: "POST",
    headers: { ...AUTH, offset: "0", file_size: String(buf.length), "Content-Type": "application/octet-stream" }, body: buf });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false || j.error) throw new Error(`upload: ${j.error?.message || j.debug_info?.message || r.status}`);
  for (let i = 0; i < 60; i++) {
    const s = await api("GET", `/${c.id}`, { fields: "status_code,status" });
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`processing failed: ${s.status || s.status_code}`);
    await wait(10000);
  }
  const pub = await api("POST", `/${me.user_id}/media_publish`, { creation_id: c.id });
  const m = await api("GET", `/${pub.id}`, { fields: "permalink,timestamp" });
  return { media_id: pub.id, ...m };
}

// per-post numbers for the virality loop: sends (shares) and saves per reach, and watch time
async function insights(limit = 50) {
  const me = await whoami();
  const media = await api("GET", `/${me.user_id}/media`, { fields: "id,caption,media_type,media_product_type,permalink,timestamp", limit: String(limit) });
  const out = [];
  for (const m of media.data || []) {
    const metrics = m.media_product_type === "REELS"
      ? "reach,views,likes,comments,shares,saved,total_interactions,ig_reels_avg_watch_time,ig_reels_video_view_total_time"
      : "reach,views,likes,comments,shares,saved,total_interactions";
    let vals = {};
    try {
      const r = await api("GET", `/${m.id}/insights`, { metric: metrics });
      for (const d of r.data || []) vals[d.name] = d.values?.[0]?.value ?? d.total_value?.value ?? null;
    } catch (e) { vals.error = e.message; }
    out.push({ id: m.id, permalink: m.permalink, timestamp: m.timestamp, type: m.media_product_type, hook: (m.caption || "").split("\n")[0].slice(0, 80), ...vals });
  }
  fs.mkdirSync(DATA, { recursive: true });
  const snap = { at: new Date().toISOString(), followers: me.followers_count, media_count: me.media_count, posts: out };
  fs.writeFileSync(path.join(DATA, "insights.json"), JSON.stringify(snap, null, 1));
  return snap;
}

async function comments(mediaId) {
  return api("GET", `/${mediaId}/comments`, { fields: "id,text,timestamp,like_count" });
}

const [cmd, ...a] = process.argv.slice(2);
const run = { whoami: () => whoami(), upload: () => upload(a[0], a[1], a.includes("--trial")), reel: () => reel(a[0], a[1], a[2] && !a[2].startsWith("--") ? a[2] : null, a.includes("--trial")), insights: () => insights(+a[0] || 50), comments: () => comments(a[0]) }[cmd];
if (!run) { console.error("commands: whoami | upload | reel | insights | comments"); process.exit(2); }
run().then((r) => console.log(JSON.stringify(r, null, 1))).catch((e) => { console.error(e.message); process.exit(1); });
