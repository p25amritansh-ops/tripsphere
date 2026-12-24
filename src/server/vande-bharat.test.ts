import { describe, expect, it } from "vitest";
import { CURATED } from "@/data/curated";
import { STATES, stateInfo } from "@/data/states";
import data from "@/data/vande-bharat.json";
import { km } from "@/lib/geo";
import { vandeBharat } from "./vande-bharat";

const nagpur = { name: "Nagpur", lat: 21.146, lon: 79.088 }, bilaspur = { name: "Bilaspur", lat: 22.09, lon: 82.15 }, raipur = { name: "Raipur", lat: 21.25, lon: 81.63 }, delhi = { name: "Delhi", lat: 28.644, lon: 77.216 }, varanasi = { name: "Varanasi", lat: 25.318, lon: 82.99 }, goa = { name: "Goa", lat: 15.4, lon: 73.9 };
const friday = "2027-01-15", saturday = "2027-01-16";

describe("Vande Bharat", () => {
  it("has plausible data for every train", () => {
    expect(data.trains.length).toBeGreaterThan(70);
    for (const t of data.trains) { const kmh = t.km / (t.mins / 60); expect(kmh, t.up).toBeGreaterThan(40); expect(kmh, t.up).toBeLessThan(110); expect(t.stops.length, t.up).toBeGreaterThan(1); for (const s of t.stops) { expect(s.lat, s.name).toBeGreaterThan(7); expect(s.lat, s.name).toBeLessThan(35); }
      const line = t.stops.slice(1).reduce((sum, s, i) => sum + km(t.stops[i], s), 0) / t.km; expect(line, t.up).toBeGreaterThan(0.6); expect(line, t.up).toBeLessThan(1.05); }
  });
  it("finds direct trains, in the right direction, end to end and part way", () => {
    expect(vandeBharat(nagpur, bilaspur, friday).options[0]).toMatchObject({ id: "vande-20826", km: 412, mins: 330, kind: "estimate" });
    expect(vandeBharat(bilaspur, nagpur, friday).options[0].id).toBe("vande-20825");
    const part = vandeBharat(nagpur, raipur, friday).options[0]; expect(part.km).toBeGreaterThan(230); expect(part.km).toBeLessThan(350); expect(part.mins).toBeLessThan(330);
    expect(vandeBharat(delhi, varanasi, friday).options.length).toBeGreaterThan(0);
  });
  it("leaves out a train on its rest day and says so", () => {
    const r = vandeBharat(nagpur, bilaspur, saturday); expect(r.options).toEqual([]); expect(r.note).toContain("Saturdays");
  });
  it("offers nothing where no direct train runs", () => { expect(vandeBharat(nagpur, goa, friday)).toEqual({ options: [], note: undefined }); });
});

describe("states", () => {
  it("knows every curated state, and other spellings", () => {
    for (const c of CURATED) expect(stateInfo(c.state), c.state).toBeTruthy();
    expect(stateInfo("National Capital Territory of Delhi")).toBe(STATES.Delhi); expect(stateInfo("Andaman and Nicobar")).toBe(STATES["Andaman and Nicobar Islands"]); expect(stateInfo("Nowhere")).toBeUndefined();
  });
  it("covers every state and union territory with a destination", () => { expect(Object.keys(STATES).filter((s) => !CURATED.some((c) => c.state === s))).toEqual([]); });
  it("has no clashing addresses", () => { expect(new Set(CURATED.map((c) => c.slug)).size).toBe(CURATED.length); });
});
