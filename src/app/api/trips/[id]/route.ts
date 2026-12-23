import { and, eq } from "drizzle-orm";
import { api, HttpError, requireUser, uuid } from "@/server/http";
import { getDb } from "@/server/db";
import { trip } from "@/server/schema";
import { getTrip, syncReminders, tripValues } from "@/server/trips";
type Ctx = RouteContext<"/api/trips/[id]">;
export const GET = api(async (_r, ctx: Ctx) => { const u = await requireUser(), t = await getTrip(uuid((await ctx.params).id), u.id); if (!t) throw new HttpError(404, "Trip not found"); return t; });
export const PUT = api(async (req, ctx: Ctx) => {
  const u = await requireUser(), id = uuid((await ctx.params).id);
  const r = await (await getDb()).update(trip).set({ ...tripValues(await req.json()), updatedAt: new Date() }).where(and(eq(trip.id, id), eq(trip.userId, u.id))).returning({ id: trip.id });
  if (!r.length) throw new HttpError(404, "Trip not found");
  await syncReminders(id);
  return { ok: true };
});
export const DELETE = api(async (_r, ctx: Ctx) => {
  const u = await requireUser(), id = uuid((await ctx.params).id);
  const r = await (await getDb()).delete(trip).where(and(eq(trip.id, id), eq(trip.userId, u.id))).returning({ id: trip.id });
  if (!r.length) throw new HttpError(404, "Trip not found");
});
