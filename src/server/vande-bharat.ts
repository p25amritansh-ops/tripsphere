import data from "@/data/vande-bharat.json";
import { hm, inr } from "@/lib/format";
import { km, type LatLon } from "@/lib/geo";
import type { Point, TransportOption } from "@/lib/types";

interface Train { up: string; down: string; url: string; sleeper?: boolean; off: number[]; km: number; mins: number; stops: (LatLon & { name: string })[] }
const TRAINS = data.trains as Train[], DAY = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
const NEAR = 30, REACH = 90; // km from a city to its station, and from a hill town to its railhead
/** Typical chair car, executive and sleeper fares: base plus a rate per km. */
const FARE = { chair: [250, 2.0], executive: [530, 3.65], sleeper: [380, 2.5] } as const;
const five = (n: number) => Math.round(n / 5) * 5, nearest = (t: Train, p: LatLon) => t.stops.map((s, i) => ({ i, away: km(s, p) })).sort((a, b) => a.away - b.away)[0];

/** Direct Vande Bharat trains between two places. Time and distance between stops are shared out from the full run. */
export function vandeBharat(from: Point, to: Point, date: string): { options: TransportOption[]; note?: string } {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(), resting: string[] = [];
  const found = TRAINS.flatMap((t) => {
    const a = nearest(t, from), b = nearest(t, to);
    if (a.i === b.i || a.away > NEAR || b.away > REACH) return [];
    const leg = (x: number, y: number) => t.stops.slice(x, y).reduce((sum, s, i) => sum + km(s, t.stops[x + i + 1]), 0);
    const share = leg(Math.min(a.i, b.i), Math.max(a.i, b.i)) / leg(0, t.stops.length - 1), rail = Math.round(t.km * share), last = b.away > NEAR ? b.away * 1.4 : 0;
    // A train that barely shortens the trip is no help.
    if (rail < 60 || last > rail * 0.6) return [];
    const number = a.i < b.i ? t.up : t.down;
    if (t.off.includes(weekday)) { resting.push(number); return []; }
    return [{ t, number, rail, last, on: t.stops[a.i].name, exit: t.stops[b.i].name, mins: Math.round((t.mins * share + (last / 40) * 60 + (last ? 30 : 0)) / 5) * 5 }];
  }).sort((x, y) => x.last - y.last || x.mins - y.mins).filter((x, _, all) => !all[0].last === !x.last).slice(0, 3);
  const options = found.map(({ t, number, rail, last, on, exit, mins }): TransportOption => {
    const price = ([base, per]: readonly [number, number]) => base + per * rail, fare = price(t.sleeper ? FARE.sleeper : FARE.chair);
    const days = t.off.length ? `Doesn't run on ${t.off.map((d) => DAY[d]).join(" or ")}.` : "Check which days it runs.";
    return {
      id: `vande-${number}`, mode: "train", kind: "estimate", title: `Vande Bharat ${number}, ${t.sleeper ? "AC 3 Tier" : "Chair Car"}`, unit: "person", low: five(fare * 0.9), high: five(fare * 1.15), km: rail + Math.round(last), mins,
      detail: `${on} to ${exit}.${last ? ` Then about ${Math.round(last)} km by road, which is in the time but not the fare.` : ""} ${t.sleeper ? "" : `Executive class is about ${inr(five(price(FARE.executive)))}. `}${days} The time is worked out from the full ${hm(t.mins)} run, so check the timetable.`,
      source: `Wikipedia route list and TripSphere rates, checked ${data.fetchedAt}`, links: [{ label: "Book on IRCTC", url: "https://www.irctc.co.in/nget/train-search" }, { label: "Timetable (NTES)", url: "https://enquiry.indianrail.gov.in/mntes/" }, { label: "About this train", url: t.url }],
    };
  });
  return { options, note: options.length ? undefined : resting.length ? `Vande Bharat ${resting.join(" and ")} serves this route but doesn't run on ${DAY[weekday]}. Try a day earlier or later.` : undefined };
}
