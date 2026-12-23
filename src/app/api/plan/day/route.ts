import { z } from "zod";
import { buildItinerary } from "@/lib/planner";
import { TAGS, planSchema, type Plan } from "@/lib/types";
import { getDestination } from "@/server/destinations";
import { api, HttpError } from "@/server/http";
import { centreOf } from "@/server/plan";

const body = z.object({ plan: planSchema, index: z.number().int().min(0).max(13).nullable(), interests: z.array(z.enum(TAGS)).optional(), seed: z.number().int().min(1).max(1000) });
/** Rebuilds one day, or every day when index is null. */
export const POST = api(async (req) => {
  const { plan: p, index, interests, seed } = body.parse(await req.json()), plan = p as Plan;
  const dest = await getDestination(plan.destination.slug);
  if (!dest || (index != null && index >= plan.days.length)) throw new HttpError(404, "That day is not in this plan");
  const inputs = { ...plan.inputs, interests: interests?.length ? interests : plan.inputs.interests };
  const { days } = buildItinerary({ dest, base: plan.hotel ?? centreOf(dest), inputs, weather: plan.weather, seed }, index == null ? undefined : { index, keep: plan.days });
  return { days };
}, { name: "plan", max: 30 });
