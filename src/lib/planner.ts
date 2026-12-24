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
      const listed = openOn(it.hours, weekday(date)), open = listed ?? openOn(it.usual, weekday(date));
      if (open && !open.length) warn = "Listed as closed on this day";
      else if (open) {
        const slot = open.find(([, b]) => b >= start + Math.min(30, it.mins));
        if (!slot) warn = listed ? "You would arrive after closing time" : "Probably closed by then. Places like this usually shut around 5 pm";
        else {
          start = Math.max(start, slot[0]);
          if (start + it.mins > slot[1]) warn = `${listed ? "Closes" : "Probably closes"} at ${clock(slot[1])}, so the visit is short`;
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

/** Typical daytime hours for ticketed sights whose real hours we can't read. Shown as an assumption, and never applied to evening stops. */
const usualHours = (p: Place) => {
  if (openOn(p.hours, 1) || p.slot === "evening" || p.slot === "sunrise" || p.tags.includes("beach")) return undefined;
  if (p.tags.includes("museum")) return "10:00-17:00";
  return (p.tags.includes("historical") && !p.tags.includes("religious")) || /\b(zoo|zoological|national park|sanctuary|gardens?)\b/i.test(p.name) ? "09:00-17:00" : undefined;
};

const sight = (p: Place): Draft => ({
  id: `s-${p.id}`, kind: "sight", title: p.name, placeId: p.id, lat: p.lat, lon: p.lon, detour: p.detour, mins: p.mins, hours: p.hours, usual: usualHours(p), url: p.url, indoor: p.indoor,
  paid: p.fee === "no" ? false : p.tags.some((t) => t === "museum" || t === "historical" || t === "adventure") && !p.tags.includes("religious"),
  notBefore: p.slot === "evening" ? EVENING : undefined,
});
export const sightDraft = sight;

/** Strictly by time of day, then to the nearest next stop within each slot. */
function bySlot(places: Place[], from: LatLon) {
  const left = [...places], out: Place[] = [];
  let here = from;
  while (left.length) {
    const first = Math.min(...left.map((p) => SLOT_ORDER[p.slot]));
    const next = left.filter((p) => SLOT_ORDER[p.slot] === first).sort((a, b) => km(here, a) - km(here, b))[0];
    out.push(next); left.splice(left.indexOf(next), 1); here = next;
  }
  return out;
}

const OUT_OF_SLOT = 1.5; // km of detour worth taking to see a "morning" place before an "afternoon" one
/** Sunrise stops first and evening stops last, with the shortest route through everything between. */
export function order(places: Place[], base: LatLon) {
  const early = bySlot(places.filter((p) => p.slot === "sunrise"), base), late = places.filter((p) => p.slot === "evening"), day = places.filter((p) => p.slot === "morning" || p.slot === "afternoon");
  if (day.length > 7) return bySlot(places, base); // shortcut: 8+ daytime stops would be slow to try in every order, no pace allows that many
  const home = (p: LatLon) => (late.length ? Math.min(...late.map((l) => km(p, l))) : km(p, base));
  let best: Place[] = day, least = Infinity;
  const walk = (path: Place[], left: Place[], cost: number) => {
    if (cost >= least) return;
    const here: LatLon = path.at(-1) ?? early.at(-1) ?? base;
    if (!left.length) { const total = cost + (path.length ? home(here) : 0); if (total < least) { least = total; best = path; } return; }
    for (const p of left) walk([...path, p], left.filter((x) => x !== p), cost + km(here, p) + (p.slot === "afternoon" ? OUT_OF_SLOT * left.filter((x) => x.slot === "morning").length : 0));
  };
  walk([], day, 0);
  return [...early, ...best, ...bySlot(late, best.at(-1) ?? early.at(-1) ?? base)];
}

const LOCAL_FOOD = /indian|regional|local|curr(y|ies)|seafood|fish|biryani|thali|tandoor|kebab|mughlai|punjabi|rajasthani|gujarati|jain|goan|kashmiri|bengali|maharashtrian|kerala|vegetarian|barbecue|street/i;

type Kitchen = Pick<Destination, "restaurants" | "dishes">;
/** Picks lunch and dinner places. `state` remembers what was used, so nothing repeats. */
function mealPicker(dest: Kitchen, food: Inputs["food"], state: { used: Set<string>; dish: number }) {
  const isVeg = (f: Listing) => f.veg === "yes" || f.veg === "only" || /vegetarian|south indian|gujarati|jain/i.test(f.cuisine ?? "");
  const dine = dest.restaurants.filter((f) => f.kind !== "cafe");
  const foods = food === "veg" ? dine.filter(isVeg) : dine;
  const dishes = food === "veg" ? dest.dishes.filter((d) => d.veg) : dest.dishes;
  return (name: "Breakfast" | "Lunch" | "Dinner", near: LatLon, index: number, notBefore?: number): Draft => {
    const id = `m-${index}-${name}`;
    if (name === "Breakfast") return { id, kind: "meal", title: "Breakfast near your stay", mins: 40, notBefore };
    const far = (f: Listing) => km(near, f) + (LOCAL_FOOD.test(f.cuisine ?? "") ? 0 : 3); // a pizza chain has to be much closer to win
    const pick = foods.filter((f) => !state.used.has(f.id) && km(near, f) < 5).sort((a, b) => far(a) - far(b))[0];
    const d = dishes.length && (!pick || LOCAL_FOOD.test(pick.cuisine ?? "")) ? dishes[state.dish++ % dishes.length] : null;
    const note = d ? `Local dish to look for: ${d.name}` : undefined;
    if (!pick) return { id, kind: "meal", title: food === "veg" ? `Vegetarian ${name.toLowerCase()} nearby` : `${name} nearby`, mins: 60, notBefore, note };
    state.used.add(pick.id);
    return { id, kind: "meal", title: `${name} at ${pick.name}`, placeId: pick.id, lat: pick.lat, lon: pick.lon, mins: 60, notBefore, note, url: pick.url };
  };
}

/** Swaps every lunch and dinner to match a diet and leaves all other stops alone. */
export function changeFood(days: Day[], dest: Kitchen, food: Inputs["food"], base: LatLon): Day[] {
  const meal = mealPicker(dest, food, { used: new Set(), dish: 0 });
  return days.map((d, i) => {
    let here = base;
    const items = d.items.map((x): Draft | Activity => {
      const name = x.kind === "meal" ? (["Lunch", "Dinner"] as const).find((n) => x.id === `m-${i}-${n}`) : undefined;
      const next = name ? { ...meal(name, here, i, x.notBefore), mins: x.mins } : x;
      if (next.lat != null && next.lon != null) here = { lat: next.lat, lon: next.lon };
      return next;
    });
    return { ...d, items: retime(items, d.date, base, d.items[0]?.start ?? USUAL) };
  });
}

/** Puts a sight where it adds the least travel without causing a new warning. Null when it doesn't fit that day. */
export function addSight(day: Day, p: Place, base: LatLon): Day | null {
  const start = day.items[0]?.start ?? USUAL, before = day.items.filter((x) => x.warn).length, leaves = day.items.some((x) => x.kind === "depart");
  const cost = (items: Activity[]) => items.reduce((a, x) => a + (x.travel?.mins ?? 0), 0);
  const end = Math.max(1, day.items.findLastIndex((x) => x.kind !== "depart" && !x.id.endsWith("-Dinner")) + 1);
  // An evening place may move into the day if the evening is taken.
  for (const item of [sight(p), { ...sight(p), notBefore: undefined }]) {
    const tries = Array.from({ length: end }, (_, i) => i + 1).map((at) => retime([...day.items.slice(0, at), item, ...day.items.slice(at)], day.date, base, start))
      .filter((items) => items.filter((x) => x.warn).length <= before && (leaves || items.at(-1)!.start <= DAY_END + 75) && items.every((x) => x.id !== `m-${x.id.split("-")[1]}-Lunch` || x.start <= 15 * 60))
      .sort((a, b) => cost(a) - cost(b));
    if (tries.length) return { ...day, items: tries[0] };
  }
  return null;
}

export interface PlanContext { dest: Pick<Destination, "attractions" | "restaurants" | "dishes" | "name">; base: LatLon; inputs: Inputs; weather: WeatherDay[]; seed?: number; compact?: boolean }

export function buildItinerary(ctx: PlanContext, only?: { index: number; keep: Day[] }): { days: Day[]; notes: string[] } {
  const { dest, inputs, weather, seed = 0, compact } = ctx, base: LatLon = { lat: ctx.base.lat, lon: ctx.base.lon }; // callers pass a whole hotel; keep its other fields out of the stops
  const notes: string[] = [];
  const kitchen = { used: new Set<string>(), dish: seed }, usedFood = kitchen.used, meal = mealPicker(dest, inputs.food, kitchen);

  const last = inputs.days - 1;
  const compose = (places: Place[], i: number): Activity[] => {
    const date = addDays(inputs.start, i), start = i === 0 ? inputs.arriveAt : places.some((p) => p.slot !== "evening" && km(base, p) > FAR_KM) ? EARLY : USUAL;
    const items: Draft[] = [];
    if (i === 0) items.push({ id: "arrive", kind: "arrive", title: `Arrive in ${dest.name} and check in`, mins: 60, ...base });
    else items.push(meal("Breakfast", base, i));
    const now = () => { const t = retime(items, date, base, start).at(-1); return t ? t.start + t.mins : start; };
    let lunch = start >= 14 * 60, here: LatLon = base;
    for (const p of places) {
      const arrive = Math.max(now() + localTrip(here, p).mins, sight(p).notBefore ?? 0);
      if (!lunch && (arrive >= LUNCH || arrive + p.mins > 14 * 60 + 15) && (now() >= 11 * 60 + 30 || p.slot === "evening")) { items.push(meal("Lunch", here, i, 12 * 60)); lunch = true; }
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
    const food = new Set(usedFood), d = kitchen.dish; // trial runs must not consume restaurants
    const items = compose(places, i);
    usedFood.clear(); food.forEach((f) => usedFood.add(f)); kitchen.dish = d;
    const sights = items.filter((x) => x.kind === "sight");
    if (sights.some((s) => s.warn)) return false;
    const end = sights.length ? sights.at(-1)!.start + sights.at(-1)!.mins : 0;
    const home = sights.length ? localTrip(sights.at(-1) as LatLon, base).mins : 0;
    const limit = i === last ? inputs.leaveAt : DAY_END + 75;
    return end + home <= limit && !items.some((x) => x.kind === "depart" && x.warn);
  };

  /** The shortest order that works with opening times, or null when the stops don't fit the day. */
  const arrange = (places: Place[], i: number) => [order(places, base), bySlot(places, base)].find((o) => fits(o, i)) ?? null;

  const rank = new Map(dest.attractions.map((p, i) => {
    const likes = p.tags.filter((t) => inputs.interests.includes(t)).length;
    const wobble = seed ? (((i + 1) * 7919 * seed) % 100) / 14 : 0; // regenerate gives a different but still sensible mix
    return [p.id, 10 - i * 0.45 + likes * 3 + wobble - (compact ? km(base, p) * 0.5 : 0)];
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
  const maxTrips = compact ? 0 : only ? 1 : Math.min(inputs.pace === "relaxed" ? Math.floor(full.length / 2) : Math.ceil(full.length / 2), groups.length);
  let trips = 0;
  for (const g of groups) {
    const i = full.filter((x) => !plan.has(x) && !((weather[x]?.rain ?? 0) >= 15)).at(-1);
    if (i == null || trips >= maxTrips) break;
    if (only && near.length && score(near[0]) > score(g[0])) break;
    let chosen: Place[] = [];
    for (const p of g) chosen = arrange([...chosen, p], i) ?? chosen;
    if (!chosen.length) continue;
    // An outing for the evening only, such as dunes at sunset, leaves the day free for the town.
    if (chosen.every((p) => p.slot === "evening")) for (const p of near) if (chosen.length < 3) { const more = arrange([...chosen, p], i); if (more) { chosen = more; taken.add(p.id); } }
    // Back in town with time to spare: add one evening stop.
    const evening = near.find((p) => p.slot === "evening" && !taken.has(p.id) && fits([...chosen, p], i));
    if (evening) taken.add(evening.id);
    plan.set(i, [...chosen, ...(evening ? [evening] : [])]); trips++;
  }

  // City days: start from the best remaining place, then prefer good places close to it.
  for (const i of [...indexes].filter((x) => !plan.has(x)).sort((a, b) => Number(full.includes(b)) - Number(full.includes(a)))) {
    const wet = (weather[i]?.rain ?? 0) >= 8;
    let chosen: Place[] = [];
    for (;;) {
      const options = near.filter((p) => !taken.has(p.id) && !chosen.includes(p)).map((p) => {
        const nearest = chosen.length ? Math.min(...chosen.map((c) => km(c, p))) : 0;
        const sameSlot = chosen.filter((c) => c.slot === p.slot).length;
        return { p, s: score(p) - nearest * (compact ? 2 : 0.55) - (sameSlot > 1 ? 4 : 0) - (wet && !p.indoor ? 4 : 0) };
      }).sort((a, b) => b.s - a.s);
      let next: Place[] | null = null;
      if (chosen.length < PER_DAY[inputs.pace]) for (const { p } of options) if ((next = arrange([...chosen, p], i))) break;
      if (!next) break;
      chosen = next;
    }
    // Nothing close by fits, so an out-of-town outing beats an empty day.
    if (!chosen.length && !compact) for (const p of far) if (!taken.has(p.id) && ![...plan.values()].some((l) => l.includes(p)) && chosen.length < PER_DAY[inputs.pace] && (!chosen.length || km(chosen[0], p) < 45)) chosen = arrange([...chosen, p], i) ?? chosen;
    chosen.forEach((p) => taken.add(p.id));
    plan.set(i, chosen);
  }

  /** Lunch can land somewhere else once every day is known, which may push a stop past closing time. */
  const settle = (places: Place[], i: number): Place[] => {
    if (!places.length || fits(places, i)) return places;
    const least = [...places].sort((a, b) => score(a) - score(b))[0];
    return arrange(places, i) ?? settle(places.filter((p) => p !== least), i);
  };

  const built = new Map(indexes.sort((a, b) => a - b).map((i) => [i, { date: addDays(inputs.start, i), items: compose(settle(plan.get(i) ?? [], i), i) }]));
  const days = only ? only.keep.map((d, i) => built.get(i) ?? d) : [...built.values()];
  const idle = days.filter((d) => !d.items.some((x) => x.kind === "sight")).length;
  if (idle) notes.push(`${idle === 1 ? "One day has" : `${idle} days have`} no sights planned because the closest options are used up or don't fit. Add your own stops, or shorten the trip.`);
  return { days, notes };
}
