// Puts one finished Reel or cover on Litterbox (anonymous, deleted after 1 hour) so Instagram can fetch it,
// and prints the temporary address. Only media under marketing/instagram/ is accepted: nothing else ever leaves.
// Usage: node marketing/instagram/tools/host.mjs <file.mp4|.png|.jpg>
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const file = path.resolve(process.argv[2] || "");
if (!file.startsWith(root + path.sep) || !/\.(mp4|png|jpe?g)$/i.test(file) || !fs.existsSync(file)) {
  console.error("Only an .mp4, .png or .jpg inside marketing/instagram/ can be hosted.");
  process.exit(2);
}
const form = new FormData();
form.set("reqtype", "fileupload");
form.set("time", "1h");
const type = /\.mp4$/i.test(file) ? "video/mp4" : /\.png$/i.test(file) ? "image/png" : "image/jpeg";
form.set("fileToUpload", new Blob([fs.readFileSync(file)], { type }), path.basename(file).replace(/[^\w.-]/g, "_"));
const r = await fetch("https://litterbox.catbox.moe/resources/internals/api.php", { method: "POST", body: form });
const url = (await r.text()).trim();
if (!r.ok || !/^https:\/\/litter\.catbox\.moe\//.test(url)) { console.error("Upload failed:", r.status, url.slice(0, 200)); process.exit(1); }
console.log(url);
