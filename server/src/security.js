// Passwords and sessions.
// - Account passwords: scrypt with a per-user salt (never stored or logged in clear).
// - Sessions: random 256-bit tokens in an HttpOnly cookie; only their SHA-256 is stored.
import crypto from "node:crypto";

const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(pw, salt, 32, SCRYPT);
  return `s1$${salt.toString("base64")}$${h.toString("base64")}`;
}

export function checkPassword(pw, stored) {
  const [v, s, h] = String(stored || "").split("$");
  if (v !== "s1" || !s || !h) return false;
  const want = Buffer.from(h, "base64");
  const got = crypto.scryptSync(pw, Buffer.from(s, "base64"), want.length, SCRYPT);
  return crypto.timingSafeEqual(want, got);
}

// hashing a dummy keeps "no such user" as slow as "wrong password"
const DUMMY = hashPassword("not-a-real-password");
export const burnPasswordTime = (pw) => checkPassword(pw, DUMMY);

export const newToken = () => crypto.randomBytes(32).toString("base64url");
export const tokenHash = (t) => crypto.createHash("sha256").update(String(t)).digest("base64url");
export const newId = (prefix) => `${prefix}_${crypto.randomBytes(9).toString("base64url")}`;

