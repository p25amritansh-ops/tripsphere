import { describe, expect, it } from "vitest";
import snapshot from "@/data/snapshot.json";
import { CURATED } from "@/data/curated";
import { budget, styleForBudget } from "./budget";
import { km } from "./geo";
import { openOn } from "./hours";
import { buildItinerary, retime } from "./planner";
import { estimateOptions, groupCost, recommend } from "./transport";
import type { Destination, Inputs, Plan, WeatherDay } from "./types";

const inputs: Inputs = {
  origin: { name: "Nagpur", lat: 21.146, lon: 79.088, iata: "NAG", station: "NGP" }, destination: "visakhapatnam", start: "2027-01-15", days: 3,
  adults: 2, children: 0, rooms: 1, style: "budget", interests: ["food", "beach"], pace: "balanced", food: "any", arriveAt: 720, leaveAt: 1020,
};
const dest = (slug: string) => ({ restaurants: [], hotels: [], ...CURATED.find((c) => c.slug === slug)!, ...(snapshot as unknown as Record<string, object>)[slug] }) as unknown as Destination;
const dry: WeatherDay[] = Array.from({ length: 14 }, () => ({ date: "2027-01-15", max: 28, min: 18, rain: 0, kind: "live" }));

describe("bundled data", () => {
  it.each(CURATED.map((c) => [c.slug, c.picks.length] as const))("%s is complete and in the right place", (slug, picks) => {
    const d = dest(slug);
    const detailed = CURATED.findIndex((c) => c.slug === slug) < 10;
    expect(d.attractions.length).toBeGreaterThanOrEqual(detailed ? picks - 1 : 3);
    expect(d.about.length).toBeGreaterThan(40); expect(d.famous.length).toBeGreaterThan(1); expect(d.dishes.length).toBeGreaterThan(1);
    for (const a of d.attractions) expect(km(d, a), a.name).toBeLessThan(141);
    for (const l of [...d.restaurants, ...d.hotels]) expect(km(d, l), l.name).toBeLessThan((d as { sparse?: boolean }).sparse ? 41 : 16);
    if (detailed) { expect(d.hotels.length).toBeGreaterThan(20); expect(d.restaurants.length).toBeGreaterThan(8); }
    for (const a of d.attractions) if (a.image) expect(a.image.license, a.name).toBeTruthy();
  });
});

describe("opening hours", () => {
  it("reads common patterns", () => {
    expect(openOn("Mo-Su 09:00-17:00", 0)).toEqual([[540, 1020]]);
    expect(openOn("Tu-Su 10:00-17:00", 1)).toEqual([]);
    expect(openOn("Mo-Su 09:00-18:00; Fr off", 5)).toEqual([]);
    expect(openOn("Mo-Fr 09:00-12:00, 14:00-17:00", 3)).toEqual([[540, 720], [840, 1020]]);
    expect(openOn("18:00-02:00", 3)).toEqual([[1080, 1560]]);
    expect(openOn("24/7", 3)).toEqual([[0, 1440]]);
  });
  it("treats rules it can't read as unknown, never as open", () => {
    expect(openOn("Apr-Sep: Mo-Su 09:00-19:00", 2)).toBeNull();
    expect(openOn(undefined, 2)).toBeNull();
  });
});

describe.each(CURATED.map((c) => c.slug))("itinerary for %s", (slug) => {
  const d = dest(slug), base = { lat: d.lat, lon: d.lon };
  it.each([1, 2, 3, 5, 10])("%i days stays realistic", (days) => {
    for (const pace of ["relaxed", "balanced", "packed"] as const) for (const start of ["2027-01-15", "2027-01-18"]) {
      const { days: out } = buildItinerary({ dest: d, base, inputs: { ...inputs, days, pace, start }, weather: dry });
      expect(out).toHaveLength(days);
      const seen = out.flatMap((x) => x.items.filter((i) => i.kind === "sight").map((i) => i.placeId));
      expect(new Set(seen).size).toBe(seen.length);
      if (days <= 3 && (days > 1 || CURATED.findIndex((c) => c.slug === slug) < 10)) expect(seen.length).toBeGreaterThan(0);
      for (const x of out) {
        x.items.forEach((it, i) => i && expect(it.start).toBeGreaterThanOrEqual(x.items[i - 1].start + x.items[i - 1].mins));
        expect(x.items.filter((i) => i.kind === "sight" && i.warn)).toEqual([]);
        expect(x.items.filter((i) => i.kind === "sight").length).toBeLessThanOrEqual(6);
        expect(x.items.reduce((a, i) => a + (i.travel?.mins ?? 0), 0)).toBeLessThan(9.5 * 60);
        expect(x.items.at(-1)!.start).toBeLessThan(24 * 60);
      }
      expect(out.at(-1)!.items.at(-1)!.kind).toBe("depart");
    }
  });
});

describe("itinerary behaviour", () => {
  const d = dest("visakhapatnam"), base = { lat: d.lat, lon: d.lon };
  const build = (o: Partial<Inputs> = {}, weather = dry, seed = 0) => buildItinerary({ dest: d, base, inputs: { ...inputs, ...o }, weather, seed });
  it("gives far places their own day, with at most one evening stop back in town", () => {
    for (const x of build({ days: 4 }).days) {
      const far = x.items.filter((i) => i.kind === "sight").map((i) => km(base, i as never) > 32);
      if (far.includes(true)) expect(far.lastIndexOf(true)).toBeGreaterThanOrEqual(far.length - 2);
    }
  });
  it("eats lunch at lunchtime and sees the town before an evening outing", () => {
    const j = dest("jaisalmer"), { days } = buildItinerary({ dest: j, base: { lat: j.lat, lon: j.lon }, inputs: { ...inputs, days: 3 }, weather: dry });
    const outing = days.find((x) => x.items.some((i) => i.title === "Sam Sand Dunes"))!;
    expect(outing.items.filter((i) => i.kind === "sight").length).toBeGreaterThan(1);
    expect(outing.items.find((i) => i.id.endsWith("-Lunch"))!.start).toBeLessThan(15 * 60);
  });
  it("only serves vegetarian places when asked", () => {
    const ids = build({ food: "veg" }).days.flatMap((x) => x.items.filter((i) => i.kind === "meal" && i.placeId).map((i) => i.placeId));
    for (const id of ids) { const r = d.restaurants.find((x) => x.id === id)!; expect(r.veg === "yes" || r.veg === "only" || /vegetarian|south indian|gujarati|jain/i.test(r.cuisine ?? "")).toBe(true); }
  });
  it("regenerates one day without touching or repeating the others", () => {
    const { days } = build();
    const next = buildItinerary({ dest: d, base, inputs, weather: dry, seed: 3 }, { index: 1, keep: days }).days;
    expect(next[0]).toBe(days[0]); expect(next[2]).toBe(days[2]);
    const ids = next.flatMap((x) => x.items.filter((i) => i.kind === "sight").map((i) => i.placeId));
    expect(new Set(ids).size).toBe(ids.length);
    expect(next[1].items).not.toEqual(days[1].items);
  });
  it("warns when an edit puts a visit on a closed day", () => {
    const [it] = retime([{ id: "x", kind: "sight", title: "Museum", mins: 60, lat: 17.7, lon: 83.3, hours: "Tu-Su 10:00-17:00" }], "2027-01-18", base, 600);
    expect(it.warn).toMatch(/closed/);
  });
});

describe("transport and budget", () => {
  const d = dest("visakhapatnam"), to = { name: d.name, lat: d.lat, lon: d.lon, iata: d.iata, station: d.station!.code };
  const options = estimateOptions(inputs.origin, to, inputs.start, [{ km: 791, mins: 608, measured: true }], 3);
  const plan = { inputs, days: buildItinerary({ dest: d, base: d, inputs, weather: dry }).days, transport: options, transportId: "train-SL", hotel: null, overrides: {} } as unknown as Plan;
  it("offers train, flight and road, all marked as estimates", () => {
    expect(new Set(options.map((o) => o.mode))).toEqual(new Set(["train", "flight", "bus", "car", "cab", "selfdrive"]));
    expect(options.every((o) => o.kind === "estimate" && o.low <= o.high)).toBe(true);
  });
  it("skips flights when a city has no airport code", () => {
    expect(estimateOptions({ ...inputs.origin, iata: undefined }, to, inputs.start, [{ km: 791, mins: 608, measured: true }], 3).some((o) => o.mode === "flight")).toBe(false);
  });
  it("never sends a train or a road trip where none can go", () => {
    const modes = (from: object, slug: string, date = inputs.start) => { const p = dest(slug); return new Set(estimateOptions({ ...inputs.origin, ...from }, { name: p.name, lat: p.lat, lon: p.lon, iata: p.iata }, date, [{ km: 900, mins: 900, measured: true }], 3).map((o) => o.mode)); };
    expect(modes({}, "andaman")).toEqual(new Set(["flight"])); expect(modes({}, "lakshadweep")).toEqual(new Set(["flight"]));
    expect(modes({ lat: 11.67, lon: 92.74, iata: "IXZ" }, "goa")).toEqual(new Set(["flight"]));
    expect(modes({}, "leh", "2027-02-10")).toEqual(new Set(["flight"]));
    const summer = modes({}, "leh", "2027-07-10"); expect(summer.has("train")).toBe(false); expect(summer.has("bus")).toBe(true);
    for (const c of CURATED.filter((x) => !["andaman", "lakshadweep", "leh"].includes(x.slug))) expect(modes({ lat: 21.146, lon: 79.088 }, c.slug).has("train"), c.slug).toBe(true);
  });
  it("prices vehicles per vehicle and seats per person", () => {
    const seat = options.find((o) => o.id === "bus")!, car = options.find((o) => o.id === "car")!;
    expect(groupCost(seat, 2, "low")).toBe(seat.low * 2);
    expect(groupCost(car, 4, "low")).toBe(car.low); expect(groupCost(car, 5, "low")).toBe(car.low * 2);
  });
  it("recommends cheaper travel for budget trips than for premium trips", () => {
    const pick = (style: "budget" | "premium") => groupCost(recommend(options, { ...inputs, style }), 2);
    expect(pick("budget")).toBeLessThan(pick("premium"));
  });
  it("adds up, honours edits and orders the tiers", () => {
    const b = budget(plan);
    expect(b.total).toBe(b.lines.reduce((a, l) => a + l.amount, 0));
    expect(b.perPerson).toBe(Math.round(b.total / 2));
    expect(b.lines.find((l) => l.key === "stay")!.amount).toBe(1200 * 2);
    expect(budget({ ...plan, overrides: { stay: 5000 } }).lines.find((l) => l.key === "stay")!.amount).toBe(5000);
    expect(budget(plan, "budget").total).toBeLessThan(budget(plan, "balanced").total);
    expect(budget(plan, "balanced").total).toBeLessThan(budget(plan, "premium").total);
    expect(styleForBudget(plan, 1_000_000)).toBe("premium"); expect(styleForBudget(plan, 500)).toBe("budget");
  });
});
