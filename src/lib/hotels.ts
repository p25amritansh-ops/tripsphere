import { km, type LatLon } from "./geo";
import type { Hotel } from "./types";

/** Relative importance of each factor. Factors with no data are left out, not guessed. */
export const HOTEL_WEIGHTS = { price: 3, rating: 3, reviews: 1, location: 2.5, flexibility: 1, details: 0.75 };

export function scoreHotel(h: Hotel, ctx: { centre: LatLon; nightly: number }) {
  const parts: [keyof typeof HOTEL_WEIGHTS, number, string][] = [];
  const away = km(h, ctx.centre);
  parts.push(["location", Math.max(0, 1 - away / 12), away < 3 ? "close to the sights in your plan" : `${away.toFixed(1)} km from the middle of your sights`]);
  if (h.pricePerNight) parts.push(["price", Math.max(0, Math.min(1, 1.3 - h.pricePerNight / (ctx.nightly * 1.6))), h.pricePerNight <= ctx.nightly ? "within your nightly budget" : "above your nightly budget"]);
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
