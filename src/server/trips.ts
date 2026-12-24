import { randomBytes } from "node:crypto";
import { and, asc, eq, gt, isNull, lte, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { addDays } from "@/lib/format";
import { remindersFor } from "@/lib/reminders";
import { planSchema, type Plan } from "@/lib/types";
import { siteUrl } from "./auth";
import { decrypt } from "./crypto";
import { getDb } from "./db";
import { emailReady, sendEmail } from "./email";
import { apiCache, booking, notification, profile, trip, user } from "./schema";

const body = z.object({ title: z.string().trim().min(1).max(100), plan: planSchema });
export function tripValues(raw: unknown) {
  if (JSON.stringify(raw).length > 400_000) throw new z.ZodError([{ code: "custom", path: ["plan"], message: "This plan is too large to save", input: undefined }]);
  const { title, plan } = body.parse(raw), start = plan.inputs.start;
  return { title, plan: plan as Plan, destination: plan.destination.name, startDate: start, endDate: addDays(start, plan.inputs.days - 1) };
}

export const bookingSchema = z.object({
  type: z.enum(["train", "flight", "hotel", "bus", "cab"]), provider: z.string().trim().min(1).max(80), reference: z.string().trim().min(3).max(40).regex(/^[\w\-/ ]+$/, "Use letters, numbers, dashes and slashes only"),
  startsAt: z.coerce.date(), endsAt: z.coerce.date().nullable().default(null),
  details: z.object({ number: z.string().trim().max(30), from: z.string().trim().max(60), to: z.string().trim().max(60), note: z.string().trim().max(300) }).partial().default({}),
}).refine((b) => b.type !== "train" || /^\d{10}$/.test(b.reference), { path: ["reference"], message: "A train PNR has 10 digits" }).refine((b) => !b.endsAt || b.endsAt > b.startsAt, { path: ["endsAt"], message: "The end must be after the start" });

export async function getTrip(id: string, userId: string) {
  const db = await getDb(), [t] = await db.select().from(trip).where(and(eq(trip.id, id), eq(trip.userId, userId)));
  if (!t) return null;
  const rows = await db.select().from(booking).where(eq(booking.tripId, id)).orderBy(asc(booking.startsAt));
  return { ...t, bookings: rows.map(({ userId: _, ...b }) => ({ ...b, reference: decrypt(b.reference) })) }; // eslint-disable-line @typescript-eslint/no-unused-vars
}
export async function getShared(token: string) {
  const [t] = await (await getDb()).select({ title: trip.title, plan: trip.plan }).from(trip).where(eq(trip.shareToken, token));
  if (t) return t; // bookings are never part of a shared trip
  const [d] = await (await getDb()).select({ value: apiCache.value }).from(apiCache).where(and(eq(apiCache.key, `share:${token}`), gt(apiCache.expiresAt, new Date())));
  return (d?.value as { title: string; plan: Plan } | undefined) ?? null;
}
const SHARE_DAYS = 90;
/** Stores a copy of an unsaved plan behind an unguessable link. It holds no name or email, can't be edited, and expires. */
export async function shareDraft(raw: unknown) {
  const { title, plan } = tripValues(raw), token = randomBytes(18).toString("base64url"), now = new Date(), expiresAt = new Date(+now + SHARE_DAYS * 864e5);
  // shortcut: kept in the expiring cache table, move to its own table when people need to manage or withdraw these links
  await (await getDb()).insert(apiCache).values({ key: `share:${token}`, value: { title, plan }, fetchedAt: now, expiresAt });
  return { token, days: SHARE_DAYS };
}

/** Makes stored reminders match the trip. A reminder whose time hasn't changed keeps its read and emailed state. */
export async function syncReminders(tripId: string) {
  const db = await getDb(), [t] = await db.select().from(trip).where(eq(trip.id, tripId));
  if (!t) return;
  const rows = await db.select().from(booking).where(eq(booking.tripId, tripId)), now = new Date();
  const next = remindersFor(t, t.plan, rows.map((b) => ({ id: b.id, type: b.type, provider: b.provider, number: b.details.number, from: b.details.from, startsAt: b.startsAt, endsAt: b.endsAt })), now);
  await db.transaction(async (tx) => {
    const future = and(eq(notification.tripId, tripId), gt(notification.dueAt, now));
    await tx.delete(notification).where(next.length ? and(future, notInArray(notification.key, next.map((r) => r.key))) : future);
    if (next.length) await tx.insert(notification).values(next.map((r) => ({ ...r, tripId, userId: t.userId }))).onConflictDoUpdate({
      target: [notification.tripId, notification.key],
      set: {
        title: sql`excluded.title`, body: sql`excluded.body`, dueAt: sql`excluded.due_at`,
        readAt: sql`case when ${notification.dueAt} = excluded.due_at then ${notification.readAt} end`, emailedAt: sql`case when ${notification.dueAt} = excluded.due_at then ${notification.emailedAt} end`,
      },
    });
  });
}

/** Emails reminders that came due in the last day, for people who asked for them. */
export async function sendDueEmails() {
  if (!emailReady()) return { sent: 0, failed: 0, skipped: "Email is not configured" };
  const db = await getDb(), now = new Date();
  const due = await db.select({ id: notification.id, title: notification.title, body: notification.body, tripId: notification.tripId, email: user.email }).from(notification)
    .innerJoin(user, eq(user.id, notification.userId)).innerJoin(profile, eq(profile.userId, notification.userId))
    .where(and(lte(notification.dueAt, now), gt(notification.dueAt, new Date(+now - 864e5)), isNull(notification.emailedAt), sql`${profile.preferences}->>'emailReminders' = 'true'`)).limit(50);
  let sent = 0, failed = 0;
  for (const d of due) {
    // Claim first, so two overlapping runs cannot email the same reminder twice.
    const claimed = await db.update(notification).set({ emailedAt: now }).where(and(eq(notification.id, d.id), isNull(notification.emailedAt))).returning({ id: notification.id });
    if (!claimed.length) continue;
    try { await sendEmail(d.email, d.title, d.body, { label: "Open your trip", url: `${siteUrl()}/trips/${d.tripId}` }); sent++; }
    catch (e) { failed++; console.warn("[reminder]", (e as Error).message); await db.update(notification).set({ emailedAt: null }).where(eq(notification.id, d.id)); }
  }
  return { sent, failed };
}
