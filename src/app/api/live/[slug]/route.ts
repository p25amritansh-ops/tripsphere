import { todayIST } from "@/lib/format";
import { getDestination } from "@/server/destinations";
import { api, HttpError } from "@/server/http";
import { alertsFor, newsFor } from "@/server/providers/news";
import { weatherFor } from "@/server/providers/weather";
/** Weather and official alerts, or with ?part=news the slower news search. Each part can fail on its own and is then null. */
export const GET = api(async (req, ctx: RouteContext<"/api/live/[slug]">) => {
  const d = await getDestination((await ctx.params).slug);
  if (!d) throw new HttpError(404, "Destination not found");
  if (new URL(req.url).searchParams.get("part") === "news") return { news: await newsFor(d).catch(() => null) };
  const [weather, alerts] = await Promise.all([weatherFor(d.lat, d.lon, todayIST(), 7).catch(() => null), alertsFor(d).catch(() => null)]);
  return { weather, alerts };
});
