import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { headers } from "next/headers";
import { appSecret } from "./crypto";
import { getDb } from "./db";
import { sendEmail } from "./email";
import * as schema from "./schema";

export const siteUrl = () => process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

const create = async () => betterAuth({
  secret: appSecret(), baseURL: siteUrl(), telemetry: { enabled: false },
  database: drizzleAdapter(await getDb(), { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true, minPasswordLength: 10, maxPasswordLength: 128, revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => sendEmail(user.email, "Reset your password", "Use this link within an hour to choose a new password. If you didn't ask for it, ignore this email.", { label: "Choose a new password", url }),
  },
  user: { deleteUser: { enabled: true } },
  rateLimit: { enabled: process.env.NODE_ENV === "production", storage: "database" },
});
let instance: ReturnType<typeof create> | undefined;
export const getAuth = () => (instance ??= create().catch((e) => { instance = undefined; throw e; }));

export async function currentUser() {
  // Read headers first: it marks the page as per-request, so builds need no secret or database.
  const h = await headers(), s = await (await getAuth()).api.getSession({ headers: h });
  return s?.user ?? null;
}
