import { addDays, clock, weekday } from "./format";
import { km, localTrip, type LatLon } from "./geo";
import { openOn } from "./hours";
import type { Activity, Day, Destination, Inputs, Listing, Place, WeatherDay } from "./types";

const EVENING = 16 * 60 + 30, LUNCH = 12 * 60 + 30, DINNER = 19 * 60 + 30, DAY_END = 19 * 60 + 45;
const SLOT_ORDER = { sunrise: 0, morning: 1, afternoon: 2, evening: 3 };
const PER_DAY = { relaxed: 3, balanced: 4, packed: 6 };
const FAR_KM = 32; // beyond this a place needs its own day
const MAX_DAY_TRIP = 13 * 60;

export type Draft = Omit<Activity, "start" | "travel">;

/** Recomputes start times, travel legs and warnings from the order of items. Used after every edit. */
export function retime(items: (Draft | Activity)[], date: string, base: LatLon, dayStart: number): Activity[] {
  let t = dayStart, here: LatLon & { detour?: number } = base;
  return items.map((it, i) => {
    const at = it.lat != null && it.lon != null ? { lat: it.lat, lon: it.lon, detour: it.detour } : null;
    const travel = at && (i > 0 || it.kind === "sight") ? localTrip(here, at) : null;
    const reach = t + (travel?.mins ?? 0);
    let start = Math.max(reach, it.notBefore ?? 0), warn: string | undefined;
    if (it.kind === "sight") {
      const open = openOn(it.hours, weekday(date));
      if (open && !open.length) warn = "Listed as closed on this day";
      else if (open) {
        const slot = open.find(([, b]) => b >= start + Math.min(30, it.mins));
        if (!slot) warn = "You would arrive after closing time";
        else {
          start = Math.max(start, slot[0]);
          if (start + it.mins > slot[1]) warn = `Closes at ${clock(slot[1])}, so the visit is short`;
        }
      }
    }
    if (it.kind === "depart" && it.notBefore != null && reach > it.notBefore) warn = "This day runs past your departure time";
    if (at) here = at;
    t = start + it.mins;
    return { ...it, start, travel, warn };
  });
}

const EARLY = 6 * 60 + 30, USUAL = 8 * 60;

const sight = (p: Place): Draft => ({
  id: `s-${p.id}`, kind: "sight", title: p.name, placeId: p.id, lat: p.lat, lon: p.lon, detour: p.detour, mins: p.mins, hours: p.hours, url: p.url, indoor: p.indoor,
  paid: p.fee === "no" ? false : p.tags.some((t) => t === "museum" || t === "historical" || t === "adventure") && !p.tags.includes("religious"),
  notBefore: p.slot === "evening" ? EVENING : undefined,
});
export const sightDraft = sight;

/** Sort by time of day first, then walk to the nearest next stop within each slot. */
function order(places: Place[], base: LatLon) {
  const left = [...places], out: Place[] = [];
  let here = base;
  while (left.length) {
    const first = Math.min(...left.map((p) => SLOT_ORDER[p.slot]));
    const next = left.filter((p) => SLOT_ORDER[p.slot] === first).sort((a, b) => km(here, a) - km(here, b))[0];
    out.push(next); left.splice(left.indexOf(next), 1); here = next;
  }
  return out;
}

const LOCAL_FOOD = /indian|regional|local|curr(y|ies)|seafood|fish|biryani|thali|tandoor|kebab|mughlai|punjabi|rajasthani|gujarati|jain|goan|kashmiri|bengali|maharashtrian|kerala|vegetarian|barbecue|street/i;

export interface PlanContext { dest: Pick<Destination, "attractions" | "restaurants" | "dishes" | "name">; base: LatLon; inputs: Inputs; weather: WeatherDay[]; seed?: number }

export function buildItinerary(ctx: PlanContext, only?: { index: number; keep: Day[] }): { days: Day[]; notes: string[] } {
  const { dest, inputs, weather, seed = 0 } = ctx, base: LatLon = { lat: ctx.base.lat, lon: ctx.base.lon }; // callers pass a whole hotel; keep its other fields out of the stops
  const notes: string[] = [];
  const usedFood = new Set<string>();
  let dish = seed;

  const isVeg = (f: Listing) => f.veg === "yes" || f.veg === "only" || /vegetarian|south indian|gujarati|jain/i.test(f.cuisine ?? "");
  const dine = dest.restaurants.filter((f) => f.kind !== "cafe");
  const foods = inputs.food === "veg" ? dine.filter(isVeg) : dine;
  const dishes = inputs.food === "veg" ? dest.dishes.filter((d) => d.veg) : dest.dishes;

  const meal = (name: "Breakfast" | "Lunch" | "Dinner", near: LatLon, index: number, notBefore?: number): Draft => {
    const id = `m-${index}-${name}`;
    if (name === "Breakfast") return { id, kind: "meal", title: "Breakfast near your stay", mins: 40, notBefore };
    const far = (f: Listing) => km(near, f) + (LOCAL_FOOD.test(f.cuisine ?? "") ? 0 : 3); // a pizza chain has to be much closer to win
    const pick = foods.filter((f) => !usedFood.has(f.id) && km(near, f) < 5).sort((a, b) => far(a) - far(b))[0];
    const d = dishes.length && (!pick || LOCAL_FOOD.test(pick.cuisine ?? "")) ? dishes[dish++ % dishes.length] : null;
    const note = d ? `Local dish to look for: ${d.name}` : undefined;
    if (!pick) return { id, kind: "meal", title: `${name} nearby`, mins: 60, notBefore, note };
    usedFood.add(pick.id);
    return { id, kind: "meal", title: `${name} at ${pick.name}`, placeId: pick.id, lat: pick.lat, lon: pick.lon, mins: 60, notBefore, note, url: pick.url };
  };

  const last = inputs.days - 1;
  const compose = (places: Place[], i: number): Activity[] => {
    const date = addDays(inputs.start, i), start = i === 0 ? inputs.arriveAt : places.some((p) => km(base, p) > FAR_KM) ? EARLY : USUAL;
    const items: Draft[] = [];
    if (i === 0) items.push({ id: "arrive", kind: "arrive", title: `Arrive in ${dest.name} and check in`, mins: 60, ...base });
    else items.push(meal("Breakfast", base, i));
    const now = () => { const t = retime(items, date, base, start).at(-1); return t ? t.start + t.mins : start; };
    let lunch = start >= 14 * 60, here: LatLon = base;
    for (const p of places) {
      const arrive = now() + localTrip(here, p).mins;
      if (!lunch && (arrive >= LUNCH || arrive + p.mins > 14 * 60 + 15) && now() >= 11 * 60 + 30) { items.push(meal("Lunch", here, i, 12 * 60)); lunch = true; }
      items.push(sight(p)); here = p;
    }
    const leave = i === last ? inputs.leaveAt : null;
    if (!lunch && (leave == null || leave >= 14 * 60 + 30)) items.push(meal("Lunch", here, i, 12 * 60));
    if (leave != null) {
      if (leave >= 22 * 60) items.push(meal("Dinner", here, i, DINNER));
      items.push({ id: "depart", kind: "depart", title: "Collect bags and leave for home", mins: 30, notBefore: leave, ...base });
    } else items.push(meal("Dinner", here.lat !== base.lat && km(here, base) > FAR_KM ? base : here, i, DINNER));
    return retime(items, date, base, start);
  };

  const fits = (places: Place[], i: number) => {
    const food = new Set(usedFood), d = dish; // trial runs must not consume restaurants
    const items = compose(places, i);
    usedFood.clear(); food.forEach((f) => usedFood.add(f)); dish = d;
    const sights = items.filter((x) => x.kind === "sight");
    if (sights.some((s) => s.warn)) return false;
    const end = sights.length ? sights.at(-1)!.start + sights.at(-1)!.mins : 0;
    const home = sights.length ? localTrip(sights.at(-1) as LatLon, base).mins : 0;
    const limit = i === last ? inputs.leaveAt : DAY_END + 75;
    return end + home <= limit && !items.some((x) => x.kind === "depart" && x.warn);
  };

  const rank = new Map(dest.attractions.map((p, i) => {
    const likes = p.tags.filter((t) => inputs.interests.includes(t)).length;
    const wobble = seed ? (((i + 1) * 7919 * seed) % 100) / 14 : 0; // regenerate gives a different but still sensible mix
    return [p.id, 10 - i * 0.45 + likes * 3 + wobble];
  }));
  const score = (p: Place) => rank.get(p.id)!;
  const taken = new Set(only ? only.keep.flatMap((d, i) => (i === only.index ? [] : d.items.map((x) => x.placeId))) : []);
  only?.keep.forEach((d, i) => i !== only.index && d.items.forEach((x) => x.kind === "meal" && x.placeId && usedFood.add(x.placeId)));
  // On a single-day regenerate, offer somewhere new first.
  if (only) only.keep[only.index].items.forEach((x) => x.placeId && rank.has(x.placeId) && rank.set(x.placeId, rank.get(x.placeId)! - 8));

  const pool = dest.attractions.filter((p) => !taken.has(p.id)).sort((a, b) => score(b) - score(a));
  const plan = new Map<number, Place[]>();
  const indexes = only ? [only.index] : Array.from({ length: inputs.days }, (_, i) => i);
  const full = indexes.filter((i) => i > 0 && i < last);

  // Day trips: group far places that sit close together, and give each group a full day.
  const far = pool.filter((p) => km(base, p) > FAR_KM);
  const near = pool.filter((p) => km(base, p) <= FAR_KM);
  const groups: Place[][] = [];
  for (const p of far) {
    if (2 * localTrip(base, p).mins + p.mins > MAX_DAY_TRIP) { notes.push(`${p.name} is about ${Math.round(localTrip(base, p).km)} km away by road, too far for a comfortable day trip. Consider staying a night there.`); continue; }
    const g = groups.find((g) => km(g[0], p) < 45);
    if (g) g.push(p); else groups.push([p]);
  }
  const maxTrips = only ? 1 : Math.min(inputs.pace === "relaxed" ? Math.floor(full.length / 2) : Math.ceil(full.length / 2), groups.length);
  let trips = 0;
  for (const g of groups) {
    const i = full.filter((x) => !plan.has(x) && !((weather[x]?.rain ?? 0) >= 15)).at(-1);
    if (i == null || trips >= maxTrips) break;
    if (only && near.length && score(near[0]) > score(g[0])) break;
    const chosen: Place[] = [];
    for (const p of g) if (fits(order([...chosen, p], base), i)) chosen.push(p);
    if (!chosen.length) continue;
    // Back in town with time to spare: add one evening stop.
    const evening = near.find((p) => p.slot === "evening" && !taken.has(p.id) && fits([...order(chosen, base), p], i));
    if (evening) taken.add(evening.id);
    plan.set(i, [...order(chosen, base), ...(evening ? [evening] : [])]); trips++;
  }

  // City days: start from the best remaining place, then prefer good places close to it.
  for (const i of [...indexes].filter((x) => !plan.has(x)).sort((a, b) => Number(full.includes(b)) - Number(full.includes(a)))) {
    const wet = (weather[i]?.rain ?? 0) >= 8;
    let chosen: Place[] = [];
    for (;;) {
      const options = near.filter((p) => !taken.has(p.id) && !chosen.includes(p)).map((p) => {
        const nearest = chosen.length ? Math.min(...chosen.map((c) => km(c, p))) : 0;
        const sameSlot = chosen.filter((c) => c.slot === p.slot).length;
        return { p, s: score(p) - nearest * 0.55 - (sameSlot > 1 ? 4 : 0) - (wet && !p.indoor ? 4 : 0) };
      }).sort((a, b) => b.s - a.s);
      const next = chosen.length < PER_DAY[inputs.pace] ? options.find(({ p }) => fits(order([...chosen, p], base), i)) : undefined;
      if (!next) break;
      chosen = order([...chosen, next.p], base);
    }
    chosen.forEach((p) => taken.add(p.id));
    plan.set(i, chosen);
  }

  const built = new Map(indexes.sort((a, b) => a - b).map((i) => [i, { date: addDays(inputs.start, i), items: compose(plan.get(i) ?? [], i) }]));
  const days = only ? only.keep.map((d, i) => built.get(i) ?? d) : [...built.values()];
  const idle = days.filter((d) => !d.items.some((x) => x.kind === "sight")).length;
  if (idle) notes.push(`${idle === 1 ? "One day has" : `${idle} days have`} no sights planned because the closest options are used up or don't fit. Add your own stops, or shorten the trip.`);
  return { days, notes };
}
