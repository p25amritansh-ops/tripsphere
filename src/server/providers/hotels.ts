import { addDays } from "@/lib/format";
import type { Destination, Hotel } from "@/lib/types";
import { cached, getJson } from "../cache";
import { getDb } from "../db";
import { priceObservation } from "../schema";

export const hotelRatesReady = () => !!process.env.LITEAPI_KEY;
interface Rates {
  data?: { hotelId: string; roomTypes: { offerRetailRate?: { amount: number }; rates: { boardType?: string; cancellationPolicies?: { refundableTag?: string } }[] }[] }[];
  hotels?: { id: string; name: string; main_photo?: string; address?: string; rating?: number; latitude?: number; longitude?: number }[];
}
export interface StayQuery { start: string; nights: number; rooms: number; adults: number; children: number }

/** Bookable rates from LiteAPI (Nuitee) when a key is set, followed by places listed in OpenStreetMap, which carry no price or rating. */
export async function hotelsFor(dest: Destination, q: StayQuery): Promise<{ hotels: Hotel[]; error?: string }> {
  const listed: Hotel[] = dest.hotels.filter((h) => !/\b(ladies|girls|boys|gents|women|student|students|working|block|quarters|pg)\b/i.test(h.name)); // not open to every traveller
  if (!hotelRatesReady() || q.nights < 1) return { hotels: listed };
  const key = process.env.LITEAPI_KEY!, kind = key.startsWith("sand") ? "test" as const : "live" as const;
  try {
    const { value, fetchedAt } = await cached(`liteapi:${kind}:${dest.lat.toFixed(3)},${dest.lon.toFixed(3)}:${JSON.stringify(q)}`, 20, async () => {
      const per = (n: number, i: number) => Math.floor(n / q.rooms) + (i < n % q.rooms ? 1 : 0);
      const r = await getJson<Rates>("https://api.liteapi.travel/v3.0/hotels/rates", {
        method: "POST", timeout: 14_000, headers: { "X-API-Key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: dest.lat, longitude: dest.lon, radius: 15000, limit: 60, checkin: q.start, checkout: addDays(q.start, q.nights), currency: "INR", guestNationality: "IN", timeout: 10, maxRatesPerHotel: 1, includeHotelData: true,
          occupancies: Array.from({ length: q.rooms }, (_, i) => ({ adults: Math.max(1, per(q.adults, i)), children: Array(per(q.children, i)).fill(9) })),
        }),
      });
      const info = new Map(r.hotels?.map((h) => [h.id, h]));
      return (r.data ?? []).flatMap((d): Hotel[] => {
        const h = info.get(d.hotelId), room = d.roomTypes[0], total = room?.offerRetailRate?.amount;
        if (!h || !total || h.latitude == null || h.longitude == null) return [];
        const rate = room.rates[0];
        return [{
          id: `lite-${h.id}`, name: h.name, lat: h.latitude, lon: h.longitude, kind: "hotel", address: h.address, image: h.main_photo?.startsWith("https://") ? h.main_photo : undefined,
          url: `https://www.google.com/travel/search?q=${encodeURIComponent(`${h.name} ${dest.name}`)}`, pricePerNight: Math.round(total / q.nights / q.rooms), rating: h.rating || undefined, ratingSource: "LiteAPI",
          breakfast: rate?.boardType ? /^(BB|BI|HB|FB|AI)/.test(rate.boardType) : undefined, refundable: rate?.cancellationPolicies?.refundableTag ? rate.cancellationPolicies.refundableTag === "RFN" : undefined,
        }];
      });
    });
    if (kind === "live" && value.length && Date.now() - +new Date(fetchedAt) < 5000)
      await (await getDb()).insert(priceObservation).values(value.slice(0, 40).map((h) => ({ provider: "liteapi", item: h.id, travelDate: q.start, amountInr: h.pricePerNight! }))).catch(() => {});
    return { hotels: [...value.map((h) => ({ ...h, fetchedAt, priceKind: kind, priceSource: kind === "test" ? "LiteAPI sandbox, not a real price" : "LiteAPI" })), ...listed] };
  } catch { return { hotels: listed, error: "Hotel prices could not be loaded just now. Showing listed places without prices." }; }
}
