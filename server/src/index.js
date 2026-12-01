// Starts Range's server: accounts, each person's Range data, and the Range app. Settings come from the environment:
//   PORT               default 8080
//   RANGE_DB           SQLite file, default ./data/range.db (put it on a persistent volume)
//   RANGE_SITE         the built app folder, default ../site
//   RANGE_SECURE_COOKIES   "always" behind an HTTPS proxy that doesn't set x-forwarded-proto; "0" for plain-http local testing
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDb } from "./db.js";
import { createApp } from "./app.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const env = process.env;
const dbFile = env.RANGE_DB || path.join(here, "..", "data", "range.db");
fs.mkdirSync(path.dirname(dbFile), { recursive: true });

const db = openDb(dbFile);
const app = createApp({
  db,
  siteDir: env.RANGE_SITE || path.join(here, "..", "..", "site"),
  secureCookies: env.RANGE_SECURE_COOKIES === "0" ? false : env.RANGE_SECURE_COOKIES === "always" ? "always" : true,
});

const server = http.createServer(app);
server.listen(+(env.PORT || 8080), () => console.log(`Range is running on port ${server.address().port}`));

const shutdown = () => { server.close(); db.close(); process.exit(0); };
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
