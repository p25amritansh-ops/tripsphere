import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { api, HttpError, requireUser, uuid } from "@/server/http";
import { getDb } from "@/server/db";
import { booking } from "@/server/schema";
import { syncReminders } from "@/server/trips";
type Ctx = RouteContext<"/api/bookings/[id]">;
/** Records a status the traveller read on the official site, with the time they entered it. */
export const PATCH = api(async (req, ctx: Ctx) => {
  const u = await requireUser(), { status } = z.object({ status: z.string().trim().min(1).max(60) }).parse(await req.json());
  const r = await (await getDb()).update(booking).set({ status, statusCheckedAt: new Date() }).where(and(eq(booking.id, uuid((await ctx.params).id)), eq(booking.userId, u.id))).returning({ id: booking.id });
  if (!r.length) throw new HttpError(404, "Booking not found");
});
export const DELETE = api(async (_r, ctx: Ctx) => {
  const u = await requireUser(), r = await (await getDb()).delete(booking).where(and(eq(booking.id, uuid((await ctx.params).id)), eq(booking.userId, u.id))).returning({ tripId: booking.tripId });
  if (!r.length) throw new HttpError(404, "Booking not found");
  await syncReminders(r[0].tripId);
});
