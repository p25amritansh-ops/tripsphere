import { CURATED, ORIGINS } from "@/data/curated";
import { MONTHS, addDays, hm, inr, range, todayIST } from "@/lib/format";
import { km } from "@/lib/geo";
import { scoreHotel } from "@/lib/hotels";
import { SPEND } from "@/lib/budget";
import { readEdit, type Edit } from "@/lib/edit";
import { photosOf, type PlacePhoto } from "@/lib/photo";
import type { Destination, Inputs, Plan, Tag } from "@/lib/types";
import { destinations, getDestination, searchPlaces } from "../destinations";
import { centreOf, transportFor } from "../plan";
import { weatherFor } from "../providers/weather";

export type Action = { type: "plan"; label: string; inputs: Inputs } | { type: "replan-day"; label: string; index: number; interests: Tag[]; compact?: boolean } | { type: "edit"; label: string; edit: Edit };
export interface Reply { text: string; actions: Action[]; sources: { label: string; url: string }[]; engine: "claude" | "rules"; photos?: PlacePhoto[] }
export interface Turn { role: "user" | "assistant"; content: string }
export interface AiContext { plan: Plan | null; homeCity?: string }
/** Swap language models by implementing this and choosing it in ai/index.ts. */
export interface AiProvider { reply(turns: Turn[], ctx: AiContext): Promise<Reply> }

export async function findOrigin(name: string) {
  const known = ORIGINS.find((o) => o.name.toLowerCase() === name.toLowerCase().replace("bangalore", "bengaluru").replace("vizag", "visakhapatnam"));
  if (known) return known;
  const [m] = await searchPlaces(name);
  return m ? { name: m.name, lat: m.lat, lon: m.lon, iata: m.iata, station: m.station } : null;
}
export const need = async (name: string) => { const d = await getDestination(name); if (!d) throw new Error(`No Indian destination called “${name}” was found.`); return d; };

export interface PlanRequest { origin: string; destination: string; start?: string; days?: number; adults?: number; children?: number; budgetPerPerson?: number; style?: Inputs["style"]; interests?: Tag[]; food?: "any" | "veg" }
export async function planAction(r: PlanRequest): Promise<Extract<Action, { type: "plan" }>> {
  const [origin, dest] = await Promise.all([findOrigin(r.origin), need(r.destination)]);
  if (!origin) throw new Error(`The starting city “${r.origin}” was not found.`);
  const days = Math.max(1, Math.min(14, r.days ?? dest.idealDays[0])), adults = r.adults ?? 2;
  return {
    type: "plan", label: `Build ${days}-day ${dest.name} plan`,
    inputs: { origin, destination: dest.slug, start: r.start && r.start >= todayIST() ? r.start : addDays(todayIST(), 21), days, adults, children: r.children ?? 0, rooms: Math.ceil(adults / 2), budget: r.budgetPerPerson, style: r.style ?? (r.budgetPerPerson && r.budgetPerPerson / days < 7000 ? "budget" : "balanced"), interests: r.interests ?? [], pace: "balanced", food: r.food ?? "any", arriveAt: 720, leaveAt: 1020 },
  };
}
/** Changes to the open trip described in the traveller's own words, as buttons. Null when the text asks for none. */
export async function editReply(text: string, plan: Plan): Promise<Pick<Reply, "text" | "actions" | "photos"> | null> {
  const d = await need(plan.destination.slug), p = readEdit(text, plan, d, plan.hotel ?? centreOf(d));
  return p && {
    text: [p.lines.length && `Here's what I'll change:\n\n${p.lines.map((l) => `• ${l}`).join("\n")}`, ...p.notes].filter(Boolean).join("\n\n"),
    actions: p.options.map((o) => ({ type: "edit", label: o.label, edit: o.edit })), photos: photosOf(p.places),
  };
}
export const overview = (d: Destination) => ({
  name: d.name, state: d.state, about: d.about, source: d.url, bestMonths: d.bestMonths.map((m) => MONTHS[m - 1]), idealDays: d.idealDays, seasons: d.seasons, dishes: d.dishes, famousFor: d.famous, gettingAround: d.gettingAround,
  sights: d.attractions.map((a) => ({ name: a.name, tags: a.tags, typicalMinutes: a.mins, hours: a.hours ?? "not verified" })),
});
export async function transportSummary(origin: string, destination: string, date?: string) {
  const [o, d] = await Promise.all([findOrigin(origin), need(destination)]);
  if (!o) throw new Error(`The starting city “${origin}” was not found.`);
  const { options } = await transportFor(o, d, date ?? addDays(todayIST(), 21), d.idealDays[0], 1, 0);
  return { from: o.name, to: d.name, options: options.map((x) => ({ option: x.title, price: `${range(x.low, x.high)} per ${x.unit}`, low: x.low, unit: x.unit, time: hm(x.mins), status: x.kind, source: x.source })) };
}
export async function restaurants(destination: string, veg: boolean, near?: { lat: number; lon: number }) {
  const d = await need(destination), at = near ?? d;
  return d.restaurants.filter((r) => !veg || r.veg === "yes" || r.veg === "only" || /vegetarian|south indian/i.test(r.cuisine ?? "")).map((r) => ({ name: r.name, cuisine: r.cuisine, hours: r.hours ?? "not listed", kmAway: +km(at, r).toFixed(1), url: r.url })).sort((a, b) => a.kmAway - b.kmAway).slice(0, 6);
}
export async function stays(destination: string, nearBeach: boolean) {
  const d = await need(destination), beaches = d.attractions.filter((a) => a.tags.includes("beach")), centre = centreOf(d);
  const beachKm = (h: { lat: number; lon: number }) => Math.min(...beaches.map((b) => km(b, h)));
  return d.hotels.map((h) => ({ h, s: scoreHotel(h, { centre, nightly: SPEND.balanced.room }).score })).sort((a, b) => nearBeach && beaches.length ? beachKm(a.h) - beachKm(b.h) : b.s - a.s).slice(0, 6)
    .map(({ h }) => ({ name: h.name, kind: h.kind, address: h.address, url: h.url, ...(nearBeach && beaches.length ? { kmToBeach: +beachKm(h).toFixed(1) } : {}), price: "no verified price" }));
}
export async function climate(destination: string, start: string, days = 5) {
  const d = await need(destination), { days: w } = await weatherFor(d.lat, d.lon, start, days), avg = (k: "max" | "min" | "rain") => Math.round(w.reduce((a, x) => a + x[k], 0) / w.length);
  return { name: d.name, kind: w[0].kind === "live" ? "forecast" : "average of the last three years", dates: `${start} to ${addDays(start, days - 1)}`, high: avg("max"), low: avg("min"), rainPerDayMm: avg("rain"), bestMonths: d.bestMonths, seasonNote: d.seasons };
}
export const suggestions = (month: number, interests: Tag[]) => CURATED.map((c) => ({ c, s: (c.bestMonths.includes(month) ? 4 : c.monsoon.includes(month) ? -4 : 0) + interests.reduce((a, t) => a + Math.min(4, c.picks.filter((p) => p[2].includes(t)).length), 0) })).sort((a, b) => b.s - a.s).slice(0, 3).map((x) => destinations.find((d) => d.slug === x.c.slug)!).filter(Boolean);
export { inr };
