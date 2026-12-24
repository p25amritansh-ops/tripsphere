import { inr } from "./format";
import { km as gc, noRail, noRoad } from "./geo";
import type { Inputs, Point, Style, TransportOption } from "./types";

/**
 * Planning assumptions, not fares. Every option built from these is labelled an estimate in the UI.
 * Edit here when fuel, toll or fare levels move.
 */
export const RATES = {
  reviewed: "2026-12",
  rail: { SL: [50, 0.45], "3A": [150, 1.2], "2A": [210, 1.75], "1A": [330, 2.95] } as Record<string, [number, number]>, // base + per km
  flight: { base: 2300, perKm: 2.1, spread: 1.9 },
  bus: { low: 1.6, high: 2.8 },
  fuelPerLitre: 105, carKmPerLitre: 16, bikeKmPerLitre: 42, tollPerKm: 1.6,
  cabPerKm: [13, 19], selfDrivePerDay: [2000, 3500],
};

const LINKS = {
  train: [
    { label: "Book on IRCTC", url: "https://www.irctc.co.in/nget/train-search" },
    { label: "Timetable and running status (NTES)", url: "https://enquiry.indianrail.gov.in/mntes/" },
  ],
  bus: [
    { label: "redBus", url: "https://www.redbus.in/" }, { label: "AbhiBus", url: "https://www.abhibus.com/" }, { label: "IntrCity", url: "https://www.intrcity.com/" },
  ],
  cab: [
    { label: "Uber Intercity", url: "https://www.uber.com/in/en/ride/intercity/" }, { label: "Ola", url: "https://www.olacabs.com/" },
  ],
  selfdrive: [{ label: "Zoomcar", url: "https://www.zoomcar.com/" }],
};
export const AIRLINES = [
  { label: "IndiGo", url: "https://www.goindigo.in/" }, { label: "Air India", url: "https://www.airindia.com/" },
  { label: "Akasa Air", url: "https://www.akasaair.com/" }, { label: "SpiceJet", url: "https://www.spicejet.com/" },
];
export const flightLinks = (from: string, to: string, date: string) => [
  { label: "Google Flights", url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${from} to ${to} on ${date}`)}` },
  { label: "Skyscanner", url: `https://www.skyscanner.co.in/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${date.slice(2).replaceAll("-", "")}/` },
];
export const directionsLink = (a: { lat: number; lon: number }, b: { lat: number; lon: number }, waypoint?: string) =>
  `https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lon}&destination=${b.lat},${b.lon}&travelmode=driving${waypoint ? `&waypoints=${encodeURIComponent(waypoint)}` : ""}`;

export interface Road { km: number; mins: number; measured: boolean; summary?: string }

export function estimateOptions(from: Point, to: Point & { stationNote?: string }, date: string, roads: Road[], days: number): TransportOption[] {
  const road = roads[0], direct = gc(from, to), out: TransportOption[] = [];
  if (road.km < 25) return out;
  const source = "TripSphere planning rates";
  const push = (o: Omit<TransportOption, "kind" | "source">) => out.push({ kind: "estimate", source, ...o });
  const five = (n: number) => Math.round(n / 5) * 5;

  if (road.km > 60 && !noRail(from) && !noRail(to)) for (const [cls, name] of [["SL", "Sleeper class"], ["3A", "AC 3 Tier"], ["2A", "AC 2 Tier"], ["1A", "AC First Class"]]) {
    const [base, per] = RATES.rail[cls], fare = base + per * road.km;
    push({
      id: `train-${cls}`, mode: "train", title: `Train, ${name}`, unit: "person", low: five(fare * 0.88), high: five(fare * 1.15), km: Math.round(road.km),
      mins: Math.round((road.km / 56) * 60 + 45),
      detail: to.stationNote ?? `${from.station ?? from.name} to ${to.station ?? to.name}. Check IRCTC for trains, seats and waiting lists.`,
      links: LINKS.train,
    });
  }
  if (from.iata && to.iata && from.iata !== to.iata && direct > 200) {
    const low = RATES.flight.base + RATES.flight.perKm * direct;
    push({
      id: "flight-est", mode: "flight", title: "Flight, economy", unit: "person", low: five(low), high: five(low * RATES.flight.spread), km: Math.round(direct),
      mins: Math.round((direct / 700) * 60 + 35 + 180 + (direct > 900 ? 0 : 20)),
      detail: `${from.iata} to ${to.iata}. The time includes about 3 hours for airports. Many routes need a connection.`, links: flightLinks(from.iata, to.iata, date),
    });
  }
  if (noRoad(from, to, date)) return out;
  if (road.km <= 1100) push({
    id: "bus", mode: "bus", title: "Intercity bus", unit: "person", low: five(road.km * RATES.bus.low), high: five(road.km * RATES.bus.high), km: Math.round(road.km),
    mins: Math.round((road.km / 45) * 60 + 30), detail: "From non-AC seats to AC sleepers. Check that a direct service runs.", links: LINKS.bus,
  });
  const maps = [{ label: "Route, fuel and food stops in Google Maps", url: directionsLink(from, to) }, { label: "EV chargers on Google Maps", url: `https://www.google.com/maps/search/${encodeURIComponent(`EV charging station near ${to.name}`)}` }];
  const toll = road.km * RATES.tollPerKm;
  const drive = (perKm: number) => ({ low: five(road.km * perKm * 0.92 + toll * 0.7), high: five(road.km * perKm * 1.15 + toll * 1.2) });
  const measured = road.measured ? "Distance and driving time are from OpenStreetMap routing" : "Distance is approximate because routing is unavailable";
  roads.slice(0, 3).forEach((r, i) => {
    const t = r.km * RATES.tollPerKm, fuel = (r.km * RATES.fuelPerLitre) / RATES.carKmPerLitre;
    push({
      id: i ? `car-${i}` : "car", mode: "car", title: i ? `Your car, route ${i + 1}` : "Your car", unit: "vehicle", low: five(fuel * 0.92 + t * 0.7), high: five(fuel * 1.15 + t * 1.2),
      km: Math.round(r.km), mins: Math.round(r.mins), detail: `About ${inr(five(fuel))} fuel and ${inr(five(t))} tolls. ${measured}, without live traffic.`, links: maps,
    });
  });
  if (road.km <= 900) push({
    id: "cab", mode: "cab", title: "Intercity cab with driver", unit: "vehicle", low: five(road.km * RATES.cabPerKm[0]), high: five(road.km * RATES.cabPerKm[1]), km: Math.round(road.km),
    mins: Math.round(road.mins * 1.08), detail: "For up to 4 people. Confirm tolls, night charges and the return leg in writing.", links: LINKS.cab,
  });
  if (road.km <= 900) {
    const d = drive(RATES.fuelPerLitre / RATES.carKmPerLitre);
    push({
      id: "selfdrive", mode: "selfdrive", title: "Self-drive rental", unit: "vehicle", km: Math.round(road.km), mins: Math.round(road.mins),
      low: five(d.low + (RATES.selfDrivePerDay[0] * days) / 2), high: five(d.high + (RATES.selfDrivePerDay[1] * days) / 2),
      detail: `Half of a ${days}-day rental plus fuel and tolls for one way. Deposits are extra.`, links: LINKS.selfdrive,
    });
  }
  if (road.km <= 600) {
    const f = (road.km * RATES.fuelPerLitre) / RATES.bikeKmPerLitre;
    push({ id: "bike", mode: "bike", title: "Your motorcycle", unit: "vehicle", low: five(f * 0.9), high: five(f * 1.2), km: Math.round(road.km), mins: Math.round(road.mins * 1.15), detail: "Fuel only, two people at most. Most toll roads don't charge two-wheelers.", links: maps });
  }
  return out;
}

/** One-way cost for the whole group. Vehicles take 4 people (motorcycles 2). */
export function groupCost(o: TransportOption, people: number, point: "low" | "mid" | "high" = "mid") {
  const each = point === "mid" ? (o.low + o.high) / 2 : o[point];
  return each * (o.unit === "person" ? people : Math.ceil(people / (o.mode === "bike" ? 2 : 4)));
}

const HOUR_VALUE: Record<Style, number> = { budget: 40, balanced: 170, premium: 700 };
/** Picks the option with the best mix of cost and time for the travel style. */
export function recommend(options: TransportOption[], inputs: Pick<Inputs, "adults" | "children" | "style">) {
  const people = inputs.adults + inputs.children;
  const usable = options.filter((o) => o.mode !== "bike" && !(o.id === "train-SL" && inputs.style !== "budget") && !(["car", "cab", "selfdrive"].includes(o.mode) && o.mins > 11 * 60));
  const cost = (o: TransportOption) => groupCost(o, people) / people + (o.mins / 60) * HOUR_VALUE[inputs.style];
  return [...(usable.length ? usable : options)].sort((a, b) => cost(a) - cost(b))[0];
}
