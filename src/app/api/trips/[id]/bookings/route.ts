import { api, HttpError, requireUser, uuid } from "@/server/http";
import { encrypt } from "@/server/crypto";
import { getDb } from "@/server/db";
import { booking } from "@/server/schema";
import { bookingSchema, getTrip, syncReminders } from "@/server/trips";
export const POST = api(async (req, ctx: RouteContext<"/api/trips/[id]/bookings">) => {
  const u = await requireUser(), id = uuid((await ctx.params).id), b = bookingSchema.parse(await req.json());
  if (!(await getTrip(id, u.id))) throw new HttpError(404, "Trip not found");
  await (await getDb()).insert(booking).values({ ...b, reference: encrypt(b.reference), tripId: id, userId: u.id });
  await syncReminders(id);
});
