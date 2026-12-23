import { flightLinks } from "@/lib/transport";
import type { TransportOption } from "@/lib/types";
import { cached, getJson } from "../cache";
import { getDb } from "../db";
import { priceObservation } from "../schema";
import { toInr } from "./fx";

export const flightsReady = () => !!process.env.DUFFEL_API_KEY;

interface Offer {
  id: string; total_amount: string; total_currency: string; owner: { name: string }; conditions?: { refund_before_departure?: { allowed: boolean } | null };
  slices: { duration: string | null; segments: { departing_at: string; arriving_at: string; marketing_carrier: { name: string; iata_code: string }; marketing_carrier_flight_number: string; passengers?: { baggages?: { type: string; quantity: number }[] }[] }[] }[];
}
const isoMins = (d: string) => { const m = d.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/); return m ? +(m[1] ?? 0) * 1440 + +(m[2] ?? 0) * 60 + +(m[3] ?? 0) : 0; };

/** Duffel flight search. Test keys return sandbox fares, which are labelled as such and never as live. */
export async function searchFlights(from: string, to: string, date: string, adults: number, children: number): Promise<TransportOption[]> {
  if (!flightsReady() || from === to) return [];
  const key = process.env.DUFFEL_API_KEY!, kind = key.startsWith("duffel_test_") ? "test" as const : "live" as const;
  const { value, fetchedAt } = await cached(`duffel:${kind}:${from}-${to}:${date}:${adults}+${children}`, 15, async () => {
    const r = await getJson<{ data: { offers: Offer[] } }>("https://api.duffel.com/air/offer_requests?return_offers=true&supplier_timeout=12000", {
      method: "POST", timeout: 20_000, headers: { Authorization: `Bearer ${key}`, "Duffel-Version": "v2", "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ data: { cabin_class: "economy", slices: [{ origin: from, destination: to, departure_date: date }], passengers: [...Array(adults).fill({ type: "adult" }), ...Array(children).fill({ age: 9 })] } }),
    });
    const offers = r.data.offers.sort((a, b) => +a.total_amount - +b.total_amount).slice(0, 25);
    const rates = new Map(await Promise.all([...new Set(offers.map((o) => o.total_currency))].map(async (c) => [c, await toInr(c)] as const)));
    return offers.map((o) => {
      const s = o.slices[0], first = s.segments[0], end = s.segments.at(-1)!, bags = first.passengers?.[0]?.baggages?.find((b) => b.type === "checked");
      const fare = Math.round((+o.total_amount * rates.get(o.total_currency)!) / (adults + children));
      return {
        id: `duffel-${o.id}`, title: `${first.marketing_carrier.name} ${first.marketing_carrier.iata_code} ${first.marketing_carrier_flight_number}`, fare,
        mins: s.duration ? isoMins(s.duration) : (+new Date(end.arriving_at) - +new Date(first.departing_at)) / 60e3, converted: o.total_currency !== "INR",
        flight: {
          airline: first.marketing_carrier.name, number: `${first.marketing_carrier.iata_code} ${first.marketing_carrier_flight_number}`, depart: first.departing_at, arrive: end.arriving_at, stops: s.segments.length - 1,
          baggage: bags ? `${bags.quantity} checked bag${bags.quantity === 1 ? "" : "s"}` : undefined, refundable: o.conditions?.refund_before_departure?.allowed,
        },
      };
    });
  });
  if (kind === "live" && value.length && Date.now() - +new Date(fetchedAt) < 5000)
    await (await getDb()).insert(priceObservation).values({ provider: "duffel", item: `${from}-${to}`, travelDate: date, amountInr: Math.min(...value.map((v) => v.fare)) }).catch(() => {});
  return value.map((v) => ({
    id: v.id, mode: "flight", title: v.title, detail: `${v.flight.stops ? `${v.flight.stops} stop${v.flight.stops > 1 ? "s" : ""}` : "Direct"}. Fare per person${v.converted ? ", converted to rupees at the daily reference rate" : ""}. Allow extra time for airports.`,
    low: v.fare, high: v.fare, unit: "person", mins: v.mins, km: 0, kind, source: kind === "test" ? "Duffel sandbox, not a real fare" : "Duffel", fetchedAt, links: flightLinks(from, to, date), flight: v.flight,
  }));
}
