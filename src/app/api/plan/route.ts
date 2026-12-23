import { inputsSchema } from "@/lib/types";
import { api } from "@/server/http";
import { createPlan } from "@/server/plan";
export const maxDuration = 60;
export const POST = api(async (req) => createPlan(inputsSchema.parse(await req.json())), { name: "plan", max: 15 });
