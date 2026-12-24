import { api } from "@/server/http";
import { curatedSlug, destinations, searchPlaces } from "@/server/destinations";
export const GET = api(async (req) => {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return { places: [] };
  const own = destinations.filter((d) => ` ${d.name.toLowerCase()}`.includes(` ${q.toLowerCase()}`)).map((d) => ({ name: d.name, state: d.state, lat: d.lat, lon: d.lon, slug: d.slug, iata: d.iata, station: d.station?.code }));
  const rest = await searchPlaces(q).catch(() => []);
  return { places: [...own, ...rest.filter((r) => !own.some((o) => o.name === r.name || o.slug === curatedSlug(r.name)))].slice(0, 7) };
}, { name: "places", max: 90 });
