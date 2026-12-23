import { getDestination } from "@/server/destinations";
import { api, HttpError } from "@/server/http";
export const GET = api(async (_r, ctx: RouteContext<"/api/destination/[slug]">) => { const d = await getDestination((await ctx.params).slug); if (!d) throw new HttpError(404, "Destination not found"); return { attractions: d.attractions }; });
