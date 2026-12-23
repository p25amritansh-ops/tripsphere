import { z } from "zod";
import { pointSchema } from "@/lib/types";
import { getDestination } from "@/server/destinations";
import { api, HttpError } from "@/server/http";
import { transportFor } from "@/server/plan";
import { flightsReady } from "@/server/providers/flights";
export const maxDuration = 30;
const body = z.object({ origin: pointSchema, destination: z.string().min(2).max(80), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), adults: z.number().int().min(1).max(12), children: z.number().int().min(0).max(8) });
export const POST = api(async (req) => {
  const q = body.parse(await req.json()), dest = await getDestination(q.destination);
  if (!dest) throw new HttpError(404, `We couldn't find “${q.destination}” in India`);
  const r = await transportFor(q.origin, dest, q.date, 3, q.adults, q.children);
  return { ...r, destination: { slug: dest.slug, name: dest.name, station: dest.station, stationNote: dest.stationNote, iata: dest.iata, airportNote: dest.airportNote }, liveFlights: flightsReady() };
}, { name: "transport", max: 30 });
