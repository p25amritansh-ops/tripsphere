import { z } from "zod";
import { inputsSchema, planSchema, type Plan } from "@/lib/types";
import { api } from "@/server/http";
import { editPlan } from "@/server/plan";
export const maxDuration = 60;
const body = z.object({ plan: planSchema, inputs: inputsSchema });
export const POST = api(async (req) => { const { plan, inputs } = body.parse(await req.json()); return editPlan(plan as Plan, inputs); }, { name: "plan", max: 15 });
