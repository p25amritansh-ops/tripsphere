import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { api, HttpError, requireUser, uuid } from "@/server/http";
import { getDb } from "@/server/db";
import { trip } from "@/server/schema";
const set = async (id: string, shareToken: string | null) => {
  const u = await requireUser(), r = await (await getDb()).update(trip).set({ shareToken }).where(and(eq(trip.id, uuid(id)), eq(trip.userId, u.id))).returning({ shareToken: trip.shareToken });
  if (!r.length) throw new HttpError(404, "Trip not found");
  return r[0];
};
export const POST = api(async (_r, ctx: RouteContext<"/api/trips/[id]/share">) => set((await ctx.params).id, randomBytes(18).toString("base64url")));
export const DELETE = api(async (_r, ctx: RouteContext<"/api/trips/[id]/share">) => set((await ctx.params).id, null));
