import { km, type LatLon } from "./geo";
import type { Hotel } from "./types";

/* Planning assumptions for a room, in rupees a night, for stays with no verified price. Always shown as a guess. */
const STARS: Record<string, number> = { 5: 12000, 4: 6000, 3: 3000, 2: 1800, 1: 1200 };
const CHAINS: [RegExp, number, string][] = [
  [/\b(novotel|four points|fairfield|courtyard|garden inn|radisson(?! blu)|holiday inn|ramada|doubletree|lemon tree|royal orchid|sarovar|regenta|golden tulip|best western|clarks)\b/i, 6000, "a large mid-range chain"],
  [/\b(oberoi|trident|leela|itc|marriott|hyatt|hilton|fairmont|sheraton|westin|radisson blu|vivanta|jw|ritz|four seasons)\b|m[eé]ridien|\btaj (lake|exotica|krishna|coromandel|falaknuma|gateway|bengal)/i, 12000, "a luxury chain"],
  [/\b(ginger|ibis)\b/i, 3000, "an economy chain"], [/\b(oyo|treebo|fabhotel)\b/i, 1500, "a budget chain"],
];
const KINDS: Record<string, [number, string]> = { hostel: [1200, "a hostel"], guest_house: [1500, "a guest house"], resort: [4500, "a resort"] };

/** What a room probably costs, from the verified or typed price, else its stars, chain or type. Null when nothing says. */
export function nightlyOf(h: Hotel): { rate: number; basis: string; known: boolean } | null {
  if (h.pricePerNight) return { rate: h.pricePerNight, basis: h.priceSource ?? "listed price", known: true };
  const star = h.stars?.match(/[1-5]/)?.[0], chain = CHAINS.find(([re]) => re.test(h.name)), kind = KINDS[h.kind];
  if (star) return { rate: STARS[star], basis: `our guess for a ${star}-star stay`, known: false };
  if (chain) return { rate: chain[1], basis: `our guess for ${chain[2]}`, known: false };
  return kind ? { rate: kind[0], basis: `our guess for ${kind[1]}`, known: false } : null;
}

/** Relative importance of each factor. Factors with no data are left out, not guessed. */
export const HOTEL_WEIGHTS = { price: 3, rating: 3, reviews: 1, location: 2.5, flexibility: 1, details: 0.75 };

export function scoreHotel(h: Hotel, ctx: { centre: LatLon; nightly: number }) {
  const parts: [keyof typeof HOTEL_WEIGHTS, number, string][] = [];
  const away = km(h, ctx.centre);
  parts.push(["location", Math.max(0, 1 - away / 12), away < 3 ? "close to the sights in your plan" : `${away.toFixed(1)} km from the middle of your sights`]);
  const room = nightlyOf(h);
  if (room) {
    const steps = Math.log2(room.rate / ctx.nightly); // 1 means twice the nightly budget
    parts.push(["price", Math.max(0, 1 - (steps > 0 ? steps * 1.2 : steps * -0.4)), steps > 0 ? "above your nightly budget" : room.known ? "within your nightly budget" : "likely to fit your nightly budget"]);
  }
  if (h.rating) parts.push(["rating", h.rating / 10, `rated ${h.rating}/10 on ${h.ratingSource}`]);
  if (h.reviews) parts.push(["reviews", Math.min(1, Math.log10(h.reviews + 1) / 3.3), `${h.reviews.toLocaleString("en-IN")} reviews`]);
  if (h.refundable != null) parts.push(["flexibility", h.refundable ? 1 : 0.2, h.refundable ? "free cancellation available" : "non-refundable rate"]);
  const known = [h.phone, h.website, h.address, h.stars].filter(Boolean).length;
  parts.push(["details", known / 4, known >= 2 ? "contact details are listed" : "few details are listed"]);
  const weight = parts.reduce((a, [k]) => a + HOTEL_WEIGHTS[k], 0);
  const score = Math.round((parts.reduce((a, [k, v]) => a + v * HOTEL_WEIGHTS[k], 0) / weight) * 100);
  const good = parts.filter(([, v]) => v >= 0.6).sort((a, b) => b[1] * HOTEL_WEIGHTS[b[0]] - a[1] * HOTEL_WEIGHTS[a[0]]).slice(0, 3).map((p) => p[2]);
  const why = (good.length ? good : [parts[0][2]]).join(", ");
  return { score, away, why: `${why[0].toUpperCase()}${why.slice(1)}.` };
}
