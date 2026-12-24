import { addDays, todayIST } from "@/lib/format";
import { styleForBudget } from "@/lib/budget";
import { km, noRail, noRoad } from "@/lib/geo";
import { nightlyOf, scoreHotel } from "@/lib/hotels";
import { SPEND } from "@/lib/budget";
import { ORIGINS } from "@/data/curated";
import { carryOver } from "@/lib/edit";
import { buildItinerary } from "@/lib/planner";
import { estimateOptions, recommend } from "@/lib/transport";
import type { Destination, Inputs, Plan, Point, TransportOption } from "@/lib/types";
import { destinations, getDestination } from "./destinations";
import { HttpError } from "./http";
import { searchFlights } from "./providers/flights";
import { hotelsFor } from "./providers/hotels";
import { roads } from "./providers/road";
import { weatherFor } from "./providers/weather";
import { vandeBharat } from "./vande-bharat";

export async function transportFor(origin: Point, dest: Destination, date: string, days: number, adults: number, children: number): Promise<{ options: TransportOption[]; notes: string[] }> {
  const notes: string[] = [], cut = noRoad(origin, dest, date), bare = noRail(dest) ?? noRail(origin);
  // When only a flight gets there, a town without an airport uses the nearest one.
  const fly = <T extends Point>(p: T): T => {
    if (!cut || p.iata) return p;
    const a = [...ORIGINS, ...destinations.filter(noRail)].filter((x) => x.iata).sort((x, y) => km(x, p) - km(y, p))[0];
    notes.push(`${p.name} has no airport in our list, so the flight uses ${a.name} (${a.iata}). Travel between them isn't included.`);
    return { ...p, iata: a.iata };
  };
  const from = fly(origin), to = fly({ name: dest.name, lat: dest.lat, lon: dest.lon, iata: dest.iata, station: dest.station?.code, stationNote: dest.stationNote });
  const [road, flights] = await Promise.all([
    roads(origin, to),
    from.iata && to.iata ? searchFlights(from.iata, to.iata, date, adults, children).catch(() => { notes.push("Flight fares could not be loaded just now, so a planning estimate is shown."); return []; }) : [],
  ]);
  const base = estimateOptions(from, to, date, road, days);
  if (base.length && bare) notes.push(cut === "Ladakh" ? "Ladakh has no railway, and its mountain roads are often closed from November to April, so only flights are shown." : cut ? `${cut} can only be reached by air or sea, so no trains or road trips are shown.` : `${bare} has no railway, so no trains are shown.`);
  const fast = base.some((o) => o.mode === "train") ? vandeBharat(origin, to, date) : { options: [] };
  if (fast.note) notes.push(fast.note);
  if (!fast.options.length && !fast.note) for (const o of base) if (o.mode === "train") o.detail += " We found no direct Vande Bharat on this route.";
  return { options: [...flights, ...fast.options, ...(flights.some((f) => f.kind === "live") ? base.filter((o) => o.id !== "flight-est") : base)], notes };
}

export const centreOf = (d: Destination, near = 32) => {
  // Middle of the walkable cluster of sights, which is a better guess for "central" than the geocoded town hall.
  const pts = d.attractions.filter((a) => Math.hypot(a.lat - d.lat, a.lon - d.lon) * 111 < near).slice(0, 6);
  return pts.length ? { lat: pts.reduce((a, p) => a + p.lat, 0) / pts.length, lon: pts.reduce((a, p) => a + p.lon, 0) / pts.length } : { lat: d.lat, lon: d.lon };
};

export async function createPlan(raw: Inputs): Promise<Plan> {
  const inputs = { ...raw };
  if (inputs.start < todayIST()) throw new HttpError(400, "Choose a start date from today onwards");
  if (inputs.days === 1 && inputs.leaveAt < inputs.arriveAt + 180) throw new HttpError(400, "For a one-day trip, leave at least 3 hours after you arrive");
  if (inputs.rooms > inputs.adults) throw new HttpError(400, "You have more rooms than adults");
  const dest = await getDestination(inputs.destination);
  if (!dest) throw new HttpError(404, `We couldn't find “${inputs.destination}” in India. Check the spelling or try the nearest city.`);
  if (!dest.attractions.length) throw new HttpError(422, `We couldn't find enough sights around ${dest.name} to build an itinerary. Try a nearby city.`);

  const notes: string[] = [], nights = inputs.days - 1;
  const [transport, stay, weather] = await Promise.all([
    transportFor(inputs.origin, dest, inputs.start, inputs.days, inputs.adults, inputs.children),
    hotelsFor(dest, { start: inputs.start, nights, rooms: inputs.rooms, adults: inputs.adults, children: inputs.children }),
    weatherFor(dest.lat, dest.lon, inputs.start, inputs.days).then((w) => w.days, () => { notes.push("Weather could not be loaded, so the plan doesn't allow for rain."); return []; }),
  ]);
  notes.push(...transport.notes); if (stay.error) notes.push(stay.error);

  const assemble = (style: Inputs["style"]): Plan => {
    const now = { ...inputs, style }, centre = centreOf(dest);
    const nightly = SPEND[style].room, open = nights ? stay.hotels.filter((h) => h.priceKind !== "test") : [];
    const within = inputs.budget ? open.filter((h) => (nightlyOf(h)?.rate ?? 0) <= nightly) : open; // with a stated budget, don't start from a stay that breaks it
    const hotel = (within.length ? within : open).map((h) => ({ h, s: scoreHotel(h, { centre, nightly }).score })).sort((a, b) => b.s - a.s)[0]?.h ?? null;
    const trip = buildItinerary({ dest, base: hotel ?? centre, inputs: now, weather });
    const best = recommend(transport.options.filter((o) => o.kind !== "test"), now);
    return {
      version: 1, inputs: { ...now, destination: dest.slug }, destination: { slug: dest.slug, name: dest.name, state: dest.state, lat: dest.lat, lon: dest.lon, image: dest.image },
      transport: transport.options, transportId: best?.id ?? "", hotel, weather, days: trip.days, notes: [...notes, ...trip.notes], overrides: {}, createdAt: new Date().toISOString(),
    };
  };
  let plan = assemble(inputs.style);
  if (inputs.budget) {
    // A stated budget wins over the chosen style if the style would overshoot it.
    const order = ["budget", "balanced", "premium"] as const, fit = styleForBudget({ ...plan, hotel: null }, inputs.budget);
    if (order.indexOf(fit) < order.indexOf(inputs.style)) { plan = assemble(fit); plan.notes.unshift(`Your budget is below a ${inputs.style} trip, so this plan uses ${fit === "budget" ? "budget-friendly" : fit} choices.`); }
  }
  if (dest.monsoon.includes(Number(inputs.start.slice(5, 7))) && dest.seasons) plan.notes.push(`Monsoon season: ${dest.seasons.monsoon}`);
  if (addDays(inputs.start, inputs.days - 1) > addDays(todayIST(), 15)) plan.notes.push("Your dates are beyond the 16-day forecast, so weather shows the average of the last three years.");
  return plan;
}

/** Changes the dates, places or people of a plan and keeps what still fits. */
export async function editPlan(old: Plan, inputs: Inputs): Promise<Plan> {
  const fresh = await createPlan(inputs), dest = await getDestination(fresh.destination.slug);
  return dest ? carryOver(old, fresh, dest, centreOf(dest)) : fresh;
}
