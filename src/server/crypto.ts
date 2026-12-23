import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

export function appSecret() {
  const s = process.env.BETTER_AUTH_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("BETTER_AUTH_SECRET must be set to at least 32 characters");
  return "local-development-only-secret-change-me";
}
const key = () => Buffer.from(hkdfSync("sha256", process.env.DATA_ENCRYPTION_KEY || appSecret(), "", "booking-reference", 32));

export function encrypt(text: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}
export function decrypt(token: string) {
  const b = Buffer.from(token, "base64url"), d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
