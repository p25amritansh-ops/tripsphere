import { desc, eq } from "drizzle-orm";
import { api, HttpError, requireUser } from "@/server/http";
import { getDb } from "@/server/db";
import { trip } from "@/server/schema";
import { syncReminders, tripValues } from "@/server/trips";
export const GET = api(async () => {
  const u = await requireUser();
  return { trips: await (await getDb()).select({ id: trip.id, title: trip.title, destination: trip.destination, startDate: trip.startDate, endDate: trip.endDate }).from(trip).where(eq(trip.userId, u.id)).orderBy(desc(trip.startDate)) };
});
export const POST = api(async (req) => {
  const u = await requireUser(), db = await getDb();
  if ((await db.$count(trip, eq(trip.userId, u.id))) >= 200) throw new HttpError(409, "You have reached 200 saved trips. Delete one first.");
  const [t] = await db.insert(trip).values({ userId: u.id, ...tripValues(await req.json()) }).returning({ id: trip.id });
  await syncReminders(t.id);
  return t;
});
