import { eq } from "drizzle-orm";
import { z } from "zod";
import { STYLES, TAGS } from "@/lib/types";
import { api, requireUser } from "@/server/http";
import { getDb } from "@/server/db";
import { profile } from "@/server/schema";
const prefs = z.object({ style: z.enum(STYLES), interests: z.array(z.enum(TAGS)).max(12), food: z.enum(["any", "veg"]), pace: z.enum(["relaxed", "balanced", "packed"]), homeCity: z.string().trim().max(60), emailReminders: z.boolean() }).partial();
export const GET = api(async () => { const u = await requireUser(), [p] = await (await getDb()).select().from(profile).where(eq(profile.userId, u.id)); return { name: u.name, email: u.email, preferences: p?.preferences ?? {} }; });
export const PUT = api(async (req) => {
  const u = await requireUser(), preferences = prefs.parse(await req.json()), row = { preferences, updatedAt: new Date() };
  await (await getDb()).insert(profile).values({ userId: u.id, ...row }).onConflictDoUpdate({ target: profile.userId, set: row });
});
