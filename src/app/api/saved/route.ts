import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { api, HttpError, requireUser } from "@/server/http";
import { getDb } from "@/server/db";
import { savedPlace } from "@/server/schema";
const place = z.object({ key: z.string().min(1).max(120), kind: z.enum(["destination", "attraction", "restaurant", "hotel"]), name: z.string().min(1).max(160), destination: z.string().min(1).max(80), url: z.url({ protocol: /^https$/ }).max(500).optional() });
export const GET = api(async () => { const u = await requireUser(); return { places: await (await getDb()).select().from(savedPlace).where(eq(savedPlace.userId, u.id)).orderBy(desc(savedPlace.createdAt)) }; });
export const POST = api(async (req) => {
  const u = await requireUser(), db = await getDb(), p = place.parse(await req.json());
  if ((await db.$count(savedPlace, eq(savedPlace.userId, u.id))) >= 500) throw new HttpError(409, "You have reached 500 saved places");
  await db.insert(savedPlace).values({ userId: u.id, ...p }).onConflictDoNothing();
});
export const DELETE = api(async (req) => { const u = await requireUser(), key = z.string().min(1).parse(new URL(req.url).searchParams.get("key")); await (await getDb()).delete(savedPlace).where(and(eq(savedPlace.userId, u.id), eq(savedPlace.key, key))); });
