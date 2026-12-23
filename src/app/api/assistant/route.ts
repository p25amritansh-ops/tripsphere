import { eq } from "drizzle-orm";
import { z } from "zod";
import { planSchema, type Plan } from "@/lib/types";
import { ask } from "@/server/ai";
import { currentUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { api } from "@/server/http";
import { profile } from "@/server/schema";
export const maxDuration = 60;
const body = z.object({ messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(2000) })).min(1).max(20).refine((m) => m.at(-1)!.role === "user" && m[0].role === "user"), plan: planSchema.nullable() });
export const POST = api(async (req) => {
  const { messages, plan } = body.parse(await req.json()), user = await currentUser();
  const [p] = user ? await (await getDb()).select().from(profile).where(eq(profile.userId, user.id)) : [];
  return ask(messages, { plan: plan as Plan | null, homeCity: p?.preferences.homeCity });
}, { name: "assistant", max: 12 });
