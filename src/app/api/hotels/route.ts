import { z } from "zod";
import { getDestination } from "@/server/destinations";
import { api, HttpError } from "@/server/http";
import { centreOf } from "@/server/plan";
import { hotelRatesReady, hotelsFor } from "@/server/providers/hotels";
export const maxDuration = 30;
const n = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const query = z.object({ destination: z.string().min(2).max(80), start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), nights: n(1, 30), adults: n(1, 12), children: n(0, 8), rooms: n(1, 8) });
export const GET = api(async (req) => {
  const q = query.parse(Object.fromEntries(new URL(req.url).searchParams)), dest = await getDestination(q.destination);
  if (!dest) throw new HttpError(404, `We couldn't find “${q.destination}” in India`);
  const r = await hotelsFor(dest, q);
  return { ...r, livePrices: hotelRatesReady(), centre: centreOf(dest), destination: { slug: dest.slug, name: dest.name, fetchedAt: dest.fetchedAt }, sights: dest.attractions.map(({ id, name, lat, lon, tags }) => ({ id, name, lat, lon, tags })) };
}, { name: "hotels", max: 30 });
