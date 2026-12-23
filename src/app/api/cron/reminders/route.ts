import { timingSafeEqual } from "node:crypto";
import { sendDueEmails } from "@/server/trips";
import { purgeCache } from "@/server/cache";
export const maxDuration = 60;
/** Called by the scheduled GitHub Action or Vercel Cron with the CRON_SECRET bearer token. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET, given = Buffer.from(req.headers.get("authorization") ?? ""), want = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== want.length || !timingSafeEqual(given, want)) return Response.json({ error: "Not allowed" }, { status: 401 });
  try { const r = await sendDueEmails(); await purgeCache(); return Response.json(r); } catch (e) { console.error("[cron]", e); return Response.json({ error: "Reminder run failed" }, { status: 500 }); }
}
