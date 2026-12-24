import { z } from "zod";
import { applyEdit } from "@/lib/edit";
import { photosOf } from "@/lib/photo";
import { buildItinerary } from "@/lib/planner";
import { TAGS, planSchema, type Plan } from "@/lib/types";
import { getDestination } from "@/server/destinations";
import { api, HttpError } from "@/server/http";
import { centreOf } from "@/server/plan";

const body = z.object({ plan: planSchema, index: z.number().int().min(0).max(13).nullable(), interests: z.array(z.enum(TAGS)).optional(), seed: z.number().int().min(1).max(1000), compact: z.boolean().optional(),
  edit: z.object({ food: z.enum(["any", "veg"]).optional(), remove: z.array(z.object({ index: z.number().int().min(0).max(13), id: z.string().max(80) })).max(20), add: z.array(z.object({ index: z.number().int().min(0).max(13), placeId: z.string().max(80) })).max(8) }).optional() });
/** Rebuilds one day, or every day when index is null. With `edit`, changes only the stops it names. */
export const POST = api(async (req) => {
  const { plan: p, index, interests, seed, compact, edit } = body.parse(await req.json()), plan = p as Plan;
  const dest = await getDestination(plan.destination.slug);
  if (!dest || (index != null && index >= plan.days.length)) throw new HttpError(404, "That day is not in this plan");
  const base = plan.hotel ?? centreOf(dest), shots = (days: Plan["days"], only: number[]) => photosOf(only.flatMap((i) => days[i]?.items ?? []).flatMap((x) => dest.attractions.find((a) => a.id === x.placeId) ?? []));
  if (edit) { const out = applyEdit(plan, dest, edit, { lat: base.lat, lon: base.lon }); return { ...out, photos: shots(out.days, [...new Set([...edit.add, ...edit.remove].map((e) => e.index))]) }; }
  const inputs = { ...plan.inputs, interests: interests?.length ? interests : plan.inputs.interests };
  const { days } = buildItinerary({ dest, base, inputs, weather: plan.weather, seed, compact }, index == null ? undefined : { index, keep: plan.days });
  return { days, photos: index == null ? [] : shots(days, [index]) };
}, { name: "plan", max: 30 });
