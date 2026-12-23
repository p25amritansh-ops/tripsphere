import { and, asc, desc, eq, gt, isNull, lte } from "drizzle-orm";
import { api, requireUser } from "@/server/http";
import { getDb } from "@/server/db";
import { notification as n } from "@/server/schema";
export const GET = api(async () => {
  const u = await requireUser(), db = await getDb(), now = new Date(), cols = { id: n.id, tripId: n.tripId, title: n.title, body: n.body, dueAt: n.dueAt, readAt: n.readAt };
  const [due, upcoming] = await Promise.all([db.select(cols).from(n).where(and(eq(n.userId, u.id), lte(n.dueAt, now))).orderBy(desc(n.dueAt)).limit(20), db.select(cols).from(n).where(and(eq(n.userId, u.id), gt(n.dueAt, now))).orderBy(asc(n.dueAt)).limit(6)]);
  return { due, upcoming };
});
export const POST = api(async () => { const u = await requireUser(), now = new Date(); await (await getDb()).update(n).set({ readAt: now }).where(and(eq(n.userId, u.id), lte(n.dueAt, now), isNull(n.readAt))); });
