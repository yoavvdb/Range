// End-to-end: the real server (in-process): accounts, each person's data, and the app.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "range-srv-"));

// ---- the Range server ----------------------------------------------------------------------------------
let range, base, ctx;
before(async () => {
  const { openDb } = await import("../src/db.js");
  const { createApp } = await import("../src/app.js");
  const site = path.join(tmp, "site"); fs.mkdirSync(site);
  fs.writeFileSync(path.join(site, "index.html"), "<!doctype html><html><head><title>Range</title></head><body>app</body></html>");
  const db = openDb(path.join(tmp, "range.db"));
  ctx = { db };
  range = http.createServer(createApp({ db, siteDir: site, secureCookies: false }));
  await new Promise((r) => range.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${range.address().port}`;
});
after(() => { range.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

// a tiny client that keeps its own session cookie
function client() {
  let cookie = "";
  const call = async (method, url, body, headers = {}) => {
    const r = await fetch(base + url, { method, headers: { ...(cookie ? { cookie } : {}), ...(method !== "GET" ? { "x-range": "1" } : {}), ...(body ? { "content-type": "application/json" } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0].endsWith("=") ? "" : sc.split(";")[0];
    const text = await r.text();
    return { status: r.status, body: text ? JSON.parse(text) : null };
  };
  return { get: (u) => call("GET", u), post: (u, b) => call("POST", u, b || {}), put: (u, b) => call("PUT", u, b), patch: (u, b) => call("PATCH", u, b), del: (u, b) => call("DELETE", u, b || {}), raw: call };
}
const A = client(), B = client();

test("accounts: sign up, sign in, sign out, guards", async () => {
  assert.equal((await A.get("/api/me")).status, 401);
  assert.equal((await A.post("/api/auth/signup", { email: "a@example.com", password: "short" })).status, 400);
  assert.equal((await A.post("/api/auth/signup", { email: "A@Example.com", password: "a-long-password" })).status, 201);
  assert.equal((await A.get("/api/me")).body.user.email, "a@example.com");
  assert.equal((await B.post("/api/auth/signup", { email: "a@example.com", password: "another-password" })).status, 409);
  assert.equal((await B.post("/api/auth/login", { email: "a@example.com", password: "wrong-password!" })).status, 401);
  assert.equal((await B.post("/api/auth/signup", { email: "b@example.com", password: "b-long-password" })).status, 201);
  // a plain username works too
  const C = client();
  assert.equal((await C.post("/api/auth/signup", { email: "x", password: "c-long-password" })).status, 400);
  assert.equal((await C.post("/api/auth/signup", { email: "Yoav_Lifts", password: "c-long-password" })).status, 201);
  assert.equal((await C.post("/api/auth/login", { email: "yoav_lifts", password: "c-long-password" })).status, 200);
  assert.equal((await C.get("/api/me")).body.user.email, "yoav_lifts");
  // changes need the X-Range header (cross-site forms can't send it)
  assert.equal((await A.raw("POST", "/api/auth/logout", null, { "x-range": "0" })).status, 403);
  // passwords are stored hashed
  const row = ctx.db.prepare("SELECT pw FROM users WHERE email = 'a@example.com'").get();
  assert.match(row.pw, /^s1\$/); assert.doesNotMatch(row.pw, /a-long-password/);
});

test("Range data follows the person between devices", async () => {
  assert.equal((await A.get("/api/data")).body.data, null);
  await A.put("/api/data", { data: { scores: { hips: 52 }, sessions: [1, 2] } });
  assert.deepEqual((await A.get("/api/data")).body.data, { scores: { hips: 52 }, sessions: [1, 2] });
  assert.equal((await B.get("/api/data")).body.data, null);
});

test("the app is served with the API address", async () => {
  const r = await fetch(base + "/");
  assert.match(await r.text(), /window\.RANGE_API="\/api"/);
  // a path that tries to climb out of the app folder (sent raw: fetch would tidy it up first)
  const status = await new Promise((resolve) => http.get({ host: "127.0.0.1", port: range.address().port, path: "/..%2f..%2f..%2fetc%2fpasswd" }, (r) => { r.resume(); resolve(r.statusCode); }));
  assert.equal(status, 403);
});

test("deleting an account removes everything", async () => {
  assert.equal((await A.del("/api/me", { password: "wrong" })).status, 401);
  assert.equal((await A.del("/api/me", { password: "a-long-password" })).status, 200);
  for (const t of ["users", "app_state", "sessions"])
    assert.equal(ctx.db.prepare(`SELECT COUNT(*) n FROM ${t} WHERE ${t === "users" ? "email = 'a@example.com'" : "user_id NOT IN (SELECT id FROM users)"}`).get().n, 0, t);
  assert.equal((await A.get("/api/me")).status, 401);
});

test("the old SugarWOD endpoints are gone", async () => {
  for (const u of ["/api/connections", "/api/workouts", "/api/providers"]) assert.equal((await B.get(u)).status, 404, u);
  for (const t of ["connections", "workouts", "push_subs"]) assert.equal(ctx.db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name = ?").get(t).n, 0, t);
});
