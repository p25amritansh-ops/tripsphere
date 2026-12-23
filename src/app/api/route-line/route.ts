import { z } from "zod";
import { api } from "@/server/http";
import { routeLine } from "@/server/providers/road";
const body = z.object({ points: z.array(z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) })).min(2).max(20) });
export const POST = api(async (req) => ({ line: await routeLine(body.parse(await req.json()).points) }), { name: "route", max: 60 });
