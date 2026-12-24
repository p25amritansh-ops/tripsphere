import type { LatLon } from "./geo";
import { km, sameTown } from "./geo";
import { tagsIn, num, NUMBER } from "./nlu";
import { addDays } from "./format";
import { addSight, buildItinerary, changeFood, retime, type Draft } from "./planner";
import type { Activity, Day, Destination, Inputs, Place, Plan, Tag } from "./types";

/** A change to an open plan that names exact stops, so it can be shown before it is made. */
export interface Edit { food?: Inputs["food"]; remove: { index: number; id: string }[]; add: { index: number; placeId: string }[] }
export interface Proposal { lines: string[]; notes: string[]; options: { label: string; edit: Edit }[]; places: Place[] }
type Where = Pick<Destination, "attractions" | "restaurants" | "dishes" | "name">;

const ADD = /\b(add|include|put|squeeze in|fit in|also (?:visit|see)|want to (?:visit|see))\b/, REMOVE = /\b(remove|drop|skip|delete|cancel|take out|leave out|without|no more|don'?t want)\b/;
const VEG = /\b(pure veg|veg|veggie|vegetarian|vegan|jain)\b/, NONVEG = /\bnon[- ]?veg(?:etarian)?\b/;
const ASKING = /restaurant|cafe|places? to eat|\bwhere\b|\bfind\b|\bwhich\b|\bshow\b|near (?:me|my)/;
/** Words that say what kind of place it is, not which one. */
const KIND = /^(beach(es)?|forts?|temples?|museums?|palaces?|parks?|gardens?|lakes?|caves?|falls|waterfalls?|hills?|valley|markets?|bazaa?rs?|viewpoints?|point|islands?|church(es)?|tombs?|national|zoo|house|complex|old|the|and|city|town|of|in)$/;
const FILLER = /^(add|include|put|squeeze|fit|visit|see|want|remove|drop|skip|delete|cancel|take|leave|out|without|more|dont|one|two|three|four|another|extra|other|some|any|a|an|the|to|on|in|into|from|for|at|of|my|our|your|me|us|i|we|it|and|also|please|can|could|would|you|like|day|days|trip|plan|itinerary|stop|stops|place|places|sight|sights|spot|spots|time|only|just|then|with|no|not|too|nice|good|first|second|third|fourth|fifth|last|st|nd|rd|th|all|every|instead|is|be|make|food|meals?|everything|places?)$/;
const words = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f']/g, "").toLowerCase().split(/[^a-z]+/).filter(Boolean);

/** Sights whose own name appears in the text: “rushikonda” is enough for Rushikonda Beach. */
export function named(text: string, places: Place[]) {
  const said = new Set(words(text)), joined = ` ${words(text).join(" ")} `;
  return places.filter((p) => { const own = words(p.name).filter((w) => !KIND.test(w)); return joined.includes(` ${words(p.name).join(" ")} `) || (own.length > 0 && own.every((w) => said.has(w))); });
}

/** Applies an edit and leaves every other stop where it was. */
export function applyEdit(plan: Plan, dest: Where, edit: Edit, base: LatLon): { inputs: Inputs; days: Day[] } {
  let days = plan.days;
  for (const r of edit.remove) days = days.map((d, i) => (i === r.index ? { ...d, items: retime(d.items.filter((x) => x.id !== r.id), d.date, base, d.items[0]?.start ?? 480) } : d));
  for (const a of edit.add) { const p = dest.attractions.find((x) => x.id === a.placeId); if (p) days = days.map((d, i) => (i === a.index ? addSight(d, p, base) ?? d : d)); }
  if (edit.food) days = changeFood(days, dest, edit.food, base);
  return { inputs: edit.food ? { ...plan.inputs, food: edit.food } : plan.inputs, days };
}

const LATEST_SIGHT = 21 * 60;
/** Keeps the stay, stops and typed costs that still make sense when a trip's details change. `fresh` is the plan built from the new details. */
export function carryOver(old: Plan, fresh: Plan, dest: Where, centre: LatLon): Plan {
  const a = old.inputs, b = fresh.inputs, last = b.days - 1;
  if (!sameTown(old.destination, fresh.destination)) return fresh;
  let hotel = last ? old.hotel ?? fresh.hotel : null;
  if (hotel?.priceKind === "live") hotel = { ...hotel, pricePerNight: undefined, priceSource: undefined, priceKind: undefined, fetchedAt: undefined }; // that price was for the old dates and people
  const base: LatLon = { lat: (hotel ?? centre).lat, lon: (hotel ?? centre).lon }, notes: string[] = [], ctx = { dest, base, inputs: b, weather: fresh.weather };
  let days: Day[], stops = fresh.notes;

  if (a.pace !== b.pace || [...a.interests].sort().join() !== [...b.interests].sort().join()) {
    const built = buildItinerary(ctx); days = built.days;
    notes.push("Your pace or interests changed, so every day was planned again.");
  } else {
    const redo: number[] = [], warned = (items: Activity[]) => items.filter((x) => x.warn).length, sightsEnd = (items: Activity[]) => Math.max(0, ...items.filter((x) => x.kind === "sight").map((x) => x.start + x.mins));
    days = Array.from({ length: b.days }, (_, i): Day => {
      const date = addDays(b.start, i), was = old.days[i];
      if (!was) { redo.push(i); return { date, items: [] }; }
      const start = was.items[0]?.start ?? 480, moved = was.items.map((x) => (x.kind === "arrive" || x.kind === "depart" ? { ...x, ...base } : x)), same = retime(moved, date, base, start);
      let items: (Draft | Activity)[] = moved;
      if (i === last && a.days !== b.days) items = [...items.filter((x) => x.kind !== "depart" && (b.leaveAt >= 22 * 60 || x.id !== `m-${i}-Dinner`)), { id: "depart", kind: "depart", title: "Collect bags and leave for home", mins: 30, notBefore: b.leaveAt, ...base }];
      else if (i === last) items = items.map((x) => (x.kind === "depart" ? { ...x, notBefore: b.leaveAt } : x));
      else if (items.some((x) => x.kind === "depart")) items = [...items.filter((x) => x.kind !== "depart"), ...(items.some((x) => x.id === `m-${i}-Dinner`) ? [] : [{ id: `m-${i}-Dinner`, kind: "meal" as const, title: `${b.food === "veg" ? "Vegetarian dinner" : "Dinner"} nearby`, mins: 60, notBefore: 19 * 60 + 30 }])];
      const next = retime(items, date, base, i === 0 && a.arriveAt !== b.arriveAt ? b.arriveAt : start);
      // New times can push stops past closing. Then a fresh day is better than a broken one.
      if (warned(next) > warned(same) || sightsEnd(next) > Math.max(LATEST_SIGHT, sightsEnd(same))) redo.push(i);
      return { date, items: next };
    });
    for (const index of redo) days = buildItinerary(ctx, { index, keep: days }).days;
    if (a.food !== b.food) days = changeFood(days, dest, b.food, base);
    const again = redo.filter((i) => old.days[i]).map((i) => i + 1);
    if (again.length) notes.push(`Day ${again.join(" and ")} was planned again, because the old stops didn't fit the new times.`);
    const shut = days.flatMap((d, i) => d.items.filter((x) => x.warn === "Listed as closed on this day").map((x) => `${x.title} (day ${i + 1})`));
    if (shut.length) notes.push(`Closed on your new dates: ${shut.join(", ")}. Move or remove ${shut.length === 1 ? "it" : "them"}, or rebuild the day.`);
    if (!days.some((d) => !d.items.some((x) => x.kind === "sight"))) stops = stops.filter((n) => !n.includes("no sights planned"));
  }

  const from = a.origin.lat === b.origin.lat && a.origin.lon === b.origin.lon, costs = from && (["days", "adults", "children", "rooms", "style"] as const).every((k) => a[k] === b[k]);
  if (!costs && Object.keys(old.overrides).length) notes.push("The amounts you typed in the budget were for the old trip, so they've been worked out again.");
  return { ...fresh, hotel, days, notes: [...notes, ...stops].slice(0, 20), overrides: costs ? old.overrides : {}, transportId: from && a.style === b.style && fresh.transport.some((o) => o.id === old.transportId) ? old.transportId : fresh.transportId };
}

/** Reads “vegetarian only and add one more beach on day 3” as changes to the open plan. Null when the text asks for none. */
export function readEdit(text: string, plan: Plan, dest: Where, base: LatLon): Proposal | null {
  const t = text.toLowerCase().replaceAll("’", "'"), dayIn = (s: string) => { if (/\blast day\b/.test(s)) return plan.days.length - 1; const m = s.match(new RegExp(`\\bday\\s*${NUMBER}\\b|\\b(\\d{1,2})(?:st|nd|rd|th)\\s+day|\\b(first|second|third|fourth|fifth|sixth|seventh)\\s+day`)); return m ? num(m[1] ?? m[2] ?? m[3]) - 1 : undefined; };
  const edit: Edit = { remove: [], add: [] }, lines: string[] = [], notes: string[] = [], places: Place[] = [], options: Proposal["options"] = [];
  const now = () => applyEdit(plan, dest, { ...edit, food: undefined }, base).days;
  let touched = false;

  if (!ASKING.test(t) && !/\bplan (?:a|me|my)\b/.test(t)) {
    const food = NONVEG.test(t) ? (/\bno non|without non|don'?t eat non|not? .{0,12}non/.test(t) ? "veg" : "any") : VEG.test(t) ? (/\bnot (?:a )?(?:veg|vegetarian)\b/.test(t) ? "any" : "veg") : undefined;
    if (food) {
      touched = true;
      if (food === plan.inputs.food) notes.push(food === "veg" ? "Your lunches and dinners are already vegetarian." : "Your meals already include non-vegetarian places.");
      else { edit.food = food; lines.push(food === "veg" ? "Make every lunch and dinner vegetarian" : "Include non-vegetarian places for meals"); }
      if (/\b(vegan|jain)\b/.test(t)) notes.push("The map only marks vegetarian places, so check with the kitchen for vegan or Jain food.");
    }
  }

  const dayName = (i: number) => `day ${i + 1}`, whole = dayIn(t);
  const remove = (part: string, day: number | undefined) => {
    const stops = now().flatMap((d, index) => d.items.filter((x) => x.kind === "sight" && (day == null || day === index)).map((x) => ({ index, x, p: dest.attractions.find((p) => p.id === x.placeId) })));
    const own = named(part, stops.flatMap((s) => s.p ?? [])), tags = tagsIn(part), hits = stops.filter((s) => s.p && (own.length ? own.includes(s.p) : s.p.tags.some((g) => tags.includes(g))));
    for (const h of hits) { edit.remove.push({ index: h.index, id: h.x.id }); lines.push(`Take ${h.x.title} off ${dayName(h.index)}`); }
    return hits;
  };
  const add = (part: string, day: number | undefined) => {
    const inPlan = new Set(now().flatMap((d) => d.items.map((x) => x.placeId))), own = named(part, dest.attractions), tags: Tag[] = tagsIn(part).filter((g) => g !== "food");
    const strange = words(part).filter((w) => w.length > 2 && !FILLER.test(w) && !KIND.test(w) && !tagsIn(w).length);
    if (!own.length && strange.length) { notes.push(`I don't have “${strange.join(" ")}” among the sights for ${dest.name}. You can add it yourself with “Add a stop” on the itinerary.`); return; }
    if (!own.length && !tags.length) return;
    const count = own.length || Math.min(4, num(part.match(new RegExp(`\\b${NUMBER}\\b(?!\\s*(?:st|nd|rd|th|$))`))?.[1] ?? "1") || 1);
    const alike = dest.attractions.filter((p) => p.tags.some((g) => tags.includes(g))), noun = words(part).filter((w) => KIND.test(w) && w.length > 3).map((w) => w.replace(/s$/, "")), exact = alike.filter((p) => noun.some((w) => p.name.toLowerCase().includes(w)));
    const all = own.length ? own : exact.some((p) => !inPlan.has(p.id)) ? exact : alike, free = all.filter((p) => !inPlan.has(p.id)), what = own.length ? "" : tags[0];
    if (!free.length) { notes.push(all.length ? `${all.map((p) => p.name).join(" and ")} ${all.length === 1 ? "is" : "are"} already in your plan${own.length ? "" : `, and I don't know another ${what} stop here`}.` : `I don't know any ${what} stops in ${dest.name}.`); return; }
    for (let n = 0; n < count; n++) {
      const days = now(), left = free.filter((p) => !edit.add.some((a) => a.placeId === p.id)), order = day != null ? [day] : days.map((_, i) => i);
      const near = (p: Place, i: number) => Math.min(...days[i].items.filter((x) => x.lat != null).map((x) => km(x as LatLon, p)), 999);
      const fit = left.flatMap((p) => order.flatMap((i) => (addSight(days[i], p, base) ? [{ p, i, far: near(p, i) }] : []))).sort((a, b) => a.far - b.far)[0];
      if (fit) { edit.add.push({ index: fit.i, placeId: fit.p.id }); lines.push(`Add ${fit.p.name} to ${dayName(fit.i)}`); places.push(fit.p); continue; }
      if (!left.length) break;
      // No room: offer a swap on that day, or the same stop on another day.
      const target = day ?? 0, p = [...left].sort((a, b) => near(a, target) - near(b, target))[0], rank = new Map(dest.attractions.map((a, i) => [a.id, i]));
      const swap = days[target].items.filter((x) => x.kind === "sight" && !edit.add.some((a) => a.placeId === x.placeId)).sort((a, b) => (rank.get(b.placeId!) ?? 0) - (rank.get(a.placeId!) ?? 0)).find((x) => { const d = days[target]; return addSight({ ...d, items: retime(d.items.filter((y) => y !== x), d.date, base, d.items[0].start) }, p, base); });
      const other = days.findIndex((d, i) => i !== target && addSight(d, p, base));
      notes.push(`There's no room for ${p.name} on ${dayName(target)} without missing a closing time or running late.${swap || other >= 0 ? " Pick what suits you:" : ""}`); places.push(p);
      if (swap) options.push({ label: `Swap ${swap.title} for ${p.name}`, edit: { remove: [{ index: target, id: swap.id }], add: [{ index: target, placeId: p.id }] } });
      if (other >= 0) options.push({ label: `Add ${p.name} to ${dayName(other)}`, edit: { remove: [], add: [{ index: other, placeId: p.id }] } });
      break;
    }
  };

  if (whole != null && (whole < 0 || whole >= plan.days.length) && (ADD.test(t) || REMOVE.test(t))) return { lines: [], notes: [`This trip has ${plan.days.length} day${plan.days.length === 1 ? "" : "s"}. Which one should I change?`], options: [], places: [] };
  const swap = t.match(/\b(?:replace|swap|switch|change)\s+(.+?)\s+(?:with|for|to|by)\s+(.+)/);
  if (swap && named(swap[1], dest.attractions).length) {
    touched = true;
    const [out] = remove(swap[1], whole);
    if (out) add(swap[2], out.index); else notes.push("That stop isn't in your plan.");
  } else {
    let mode: "add" | "remove" | undefined;
    for (const part of t.split(/[,;.!?]|\band\b|\bbut\b|\bthen\b|\bplus\b/)) {
      if (REMOVE.test(part)) mode = "remove"; else if (ADD.test(part)) mode = "add";
      if (!mode || (VEG.test(part) && !tagsIn(part).some((g) => g !== "food"))) continue;
      const day = dayIn(part) ?? whole;
      if (mode === "add") { const before = lines.length + notes.length; add(part, day); touched ||= lines.length + notes.length > before; }
      else if (remove(part, day).length) touched = true;
      else if (tagsIn(part).length || named(part, dest.attractions).length) { touched = true; notes.push(`I found nothing like that to remove${day == null ? "" : ` on ${dayName(day)}`}.`); }
    }
  }
  if (!touched) return null;
  const main = lines.length ? [{ label: lines.length === 1 ? lines[0] : "Make these changes", edit }] : [];
  // The follow-up choices carry the other changes too, so one press does everything.
  const more = options.slice(0, 2).map((o) => ({ label: o.label, edit: { food: edit.food, remove: [...edit.remove, ...o.edit.remove], add: [...edit.add, ...o.edit.add] } }));
  return { lines, notes, places, options: more.length ? [...more, ...main.map((m) => ({ ...m, label: lines.length === 1 ? `Only ${lines[0][0].toLowerCase()}${lines[0].slice(1)}` : "Only make the other changes" }))] : main };
}
