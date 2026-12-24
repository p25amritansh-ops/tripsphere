import { describe, expect, it } from "vitest";
import snapshot from "@/data/snapshot.json";
import { CURATED } from "@/data/curated";
import { applyEdit, carryOver, readEdit } from "./edit";
import { nightlyOf, scoreHotel } from "./hotels";
import { budget } from "./budget";
import { phoneOf } from "./phone";
import { buildItinerary, order, retime } from "./planner";
import type { Destination, Hotel, Inputs, Plan } from "./types";

const dest = (slug: string) => ({ restaurants: [], hotels: [], ...CURATED.find((c) => c.slug === slug)!, ...(snapshot as unknown as Record<string, object>)[slug] }) as unknown as Destination;
const inputs: Inputs = { origin: { name: "Nagpur", lat: 21.146, lon: 79.088 }, destination: "visakhapatnam", start: "2027-01-15", days: 3, adults: 2, children: 0, rooms: 1, style: "balanced", interests: [], pace: "relaxed", food: "any", arriveAt: 720, leaveAt: 1020 };
const make = (d: Destination, o: Partial<Inputs> = {}) => { const i = { ...inputs, destination: d.slug, ...o }; return { inputs: i, days: buildItinerary({ dest: d, base: d, inputs: i, weather: [] }).days, transport: [], transportId: "", hotel: null, overrides: {} } as unknown as Plan; };
const sights = (p: Pick<Plan, "days">, i: number) => p.days[i].items.filter((x) => x.kind === "sight").map((x) => x.title);

describe("changing a plan in words", () => {
  const d = dest("visakhapatnam"), plan = make(d);
  it("handles a diet change and a new stop in one request", () => {
    const p = readEdit("vegetarian only and add one more beach on day 3", plan, d, d)!;
    expect(p.lines[0]).toMatch(/vegetarian/);
    const { days, inputs: next } = applyEdit(plan, d, p.options[0].edit, d);
    expect(next.food).toBe("veg");
    const added = p.places[0]; expect(added.tags).toContain("beach");
    expect(sights({ days }, 2)).toContain(added.name);
    for (const m of days.flatMap((x) => x.items).filter((x) => x.kind === "meal" && x.placeId)) { const r = d.restaurants.find((x) => x.id === m.placeId)!; expect(r.veg === "yes" || r.veg === "only" || /vegetarian|south indian|gujarati|jain/i.test(r.cuisine ?? ""), m.title).toBe(true); }
    expect(sights({ days }, 0)).toEqual(sights(plan, 0));
  });
  it("removes a stop by name and keeps the rest", () => {
    const [first, ...rest] = sights(plan, 0), p = readEdit(`Please remove ${first}`, plan, d, d)!;
    expect(sights(applyEdit(plan, d, p.options[0].edit, d), 0)).toEqual(rest);
  });
  it("says when it doesn't know a place instead of adding another", () => { const p = readEdit("add Marine Drive to day 2", plan, d, d)!; expect(p.options).toEqual([]); expect(p.notes[0]).toMatch(/marine drive/); });
  it("says when the day doesn't exist", () => expect(readEdit("add a beach on day 9", plan, d, d)!.notes[0]).toMatch(/3 days/));
  it("leaves other questions alone", () => { for (const q of ["Vegetarian restaurants near my hotel", "What is the weather like?", "Make day 2 less driving-heavy", "Replace day 2 with adventure activities"]) expect(readEdit(q, plan, d, d), q).toBeNull(); });
});

describe("stop order and hours", () => {
  const d = dest("jaipur"), pick = (...names: string[]) => names.map((n) => d.attractions.find((a) => a.name === n)!);
  it("visits neighbours together", () => {
    const o = order(pick("Hawa Mahal", "Galtaji", "Jantar Mantar"), d).map((p) => p.name);
    expect(Math.abs(o.indexOf("Hawa Mahal") - o.indexOf("Jantar Mantar"))).toBe(1);
  });
  it("never plans a fort or museum after its usual closing time", () => {
    for (const slug of ["jaipur", "delhi", "hyderabad"]) for (const pace of ["balanced", "packed"] as const) for (const x of make(dest(slug), { pace, days: 2, food: "veg" }).days.flatMap((y) => y.items)) if (x.usual) expect(x.start + x.mins, x.title).toBeLessThanOrEqual(17 * 60);
  });
  it("warns when an edit puts one there", () => expect(retime([{ id: "x", kind: "sight", title: "Fort", mins: 60, lat: 27, lon: 75.8, usual: "09:00-17:00" }], "2027-01-18", { lat: 27, lon: 75.8 }, 1040)[0].warn).toMatch(/Probably closed/));
});

describe("the chosen stay and the budget", () => {
  const h = (o: Partial<Hotel>) => ({ id: "h", name: "Hotel", kind: "hotel", lat: 26.9, lon: 75.8, url: "https://x.y", ...o }) as Hotel;
  const plan = make(dest("jaipur"), { days: 2 }), stay = (hotel: Hotel) => budget({ ...plan, hotel }).lines.find((l) => l.key === "stay")!;
  it("moves the hotel line with the stay", () => {
    expect(stay(h({ name: "Trident", stars: "5" })).amount).toBeGreaterThan(stay(h({ kind: "guest_house" })).amount);
    expect(stay(h({ pricePerNight: 4321, priceSource: "the rate you entered" }))).toMatchObject({ amount: 4321, basis: expect.stringContaining("the rate you entered") });
    expect(nightlyOf(h({ name: "Hotel Taj Mahal" }))).toBeNull();
  });
  it("scores a luxury hotel low for a small budget", () => { const c = { centre: { lat: 26.9, lon: 75.8 }, nightly: 1200 }; expect(scoreHotel(h({ stars: "5", phone: "1", website: "x", address: "y" }), c).score).toBeLessThan(scoreHotel(h({ kind: "guest_house" }), c).score); });
});

it("shows only phone numbers of the right length", () => {
  expect(phoneOf("+91-0141-4050700")?.href).toBe("tel:+911414050700"); expect(phoneOf("00919461455529")?.text).toBe("+91 94614 55529"); expect(phoneOf("1-800-102-2333")?.href).toBe("tel:18001022333");
  expect(phoneOf("+9170325526339")).toBeNull(); expect(phoneOf("+9170325526339; 09705995566")?.href).toBe("tel:+919705995566"); expect(phoneOf(undefined)).toBeNull();
});

describe("editing the trip's details", () => {
  const d = dest("visakhapatnam"), stay = d.hotels.at(-1)!, options = [{ id: "bus" }, { id: "train-SL" }] as Plan["transport"];
  const full = (o: Partial<Inputs> = {}): Plan => ({ ...make(d, o), destination: { slug: d.slug, name: d.name, state: d.state, lat: d.lat, lon: d.lon }, hotel: d.hotels[0], weather: [], notes: [], transport: options, transportId: "bus" });
  const old: Plan = { ...full(), hotel: stay, transportId: "train-SL", overrides: { food: 999 } };
  old.days = old.days.map((x, i) => (i === 1 ? { ...x, items: retime([...x.items, { id: "mine", kind: "custom", title: "Meet Asha", mins: 30 }], x.date, stay, 480) } : x));
  const edit = (o: Partial<Inputs>) => carryOver(old, full(o), d, d), everySight = (p: Plan) => p.days.flatMap((_, i) => sights(p, i));
  it("moves the dates and keeps the stay, stops, travel and typed costs", () => {
    const p = edit({ start: "2027-01-22" });
    expect(p.days.map((x) => x.date)).toEqual(["2027-01-22", "2027-01-23", "2027-01-24"]);
    expect(everySight(p)).toEqual(everySight(old)); expect(p.days[1].items.at(-1)!.title).toBe("Meet Asha");
    expect(p).toMatchObject({ hotel: { id: stay.id }, transportId: "train-SL", overrides: { food: 999 } });
  });
  it("keeps stops but not typed costs when more people come", () => { const p = edit({ adults: 4, rooms: 2 }); expect(everySight(p)).toEqual(everySight(old)); expect(p.inputs.adults).toBe(4); expect(p.overrides).toEqual({}); expect(p.notes.join()).toMatch(/amounts you typed/); });
  it("adds and removes days around the ones already planned", () => {
    for (const days of [1, 2, 4, 6]) {
      const p = edit({ days }), all = everySight(p), leaves = p.days.flatMap((x, i) => x.items.filter((y) => y.kind === "depart").map(() => i));
      expect(p.days).toHaveLength(days); expect(leaves, `${days} days`).toEqual([days - 1]); expect(p.days.at(-1)!.items.at(-1)!.kind).toBe("depart");
      expect(new Set(all).size, "no repeats").toBe(all.length); expect(!!p.hotel).toBe(days > 1);
      if (days > 3) { expect(sights(p, 0)).toEqual(sights(old, 0)); expect(sights(p, 1)).toEqual(sights(old, 1)); expect(sights(p, 2)).toEqual(sights(old, 2)); }
    }
  });
  it("replans a day only when its stops can't fit the new times", () => {
    const p = edit({ arriveAt: 19 * 60 }); expect(p.days[0].items[0].start).toBe(19 * 60); expect(p.days[0].items.filter((x) => x.kind === "sight" && x.warn)).toEqual([]);
    expect(sights(p, 1)).toEqual(sights(old, 1)); expect(p.notes[0]).toMatch(/Day 1 was planned again/);
  });
  it("drops a live price that was for other dates", () => expect(carryOver({ ...old, hotel: { ...stay, pricePerNight: 5000, priceKind: "live" } }, full(), d, d).hotel!.pricePerNight).toBeUndefined());
  it("starts again for a new destination", () => { const fresh = { ...full(), destination: { ...old.destination, slug: "goa", lat: 15.4, lon: 73.9 } }; expect(carryOver(old, fresh, d, d)).toBe(fresh); });
});
