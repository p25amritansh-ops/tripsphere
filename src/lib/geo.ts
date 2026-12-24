export interface LatLon { lat: number; lon: number }

export function km(a: LatLon, b: LatLon) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** True for one town, even when a trip saved earlier holds its older short name. */
export const sameTown = (a: LatLon & { slug: string }, b: LatLon & { slug: string }) => a.slug === b.slug || km(a, b) < 1;

/** The island group a place is on, or null for the mainland. No road or railway crosses the sea. */
export const islands = (p: LatLon) => (p.lon > 92 && p.lat < 14.5 ? "The Andaman and Nicobar Islands" : p.lon < 74.5 && p.lat < 12.6 ? "Lakshadweep" : null);
/** The region of a place that no railway reaches, or null. */
export const noRail = (p: LatLon) => islands(p) ?? (p.lat > 33.2 && p.lon > 76 ? "Ladakh" : null);
/** The region that can't be reached by road from the other place on that date, or null. Ladakh's mountain passes are often shut from November to April. */
export const noRoad = (a: LatLon, b: LatLon, date: string) => (islands(a) !== islands(b) ? islands(b) ?? islands(a) : noRail(a) !== noRail(b) && [11, 12, 1, 2, 3, 4].includes(+date.slice(5, 7)) ? "Ladakh" : null);

interface Stop extends LatLon { detour?: number }
/** Estimated local trip: straight line stretched to road length, at Indian city, highway or hill speeds. */
export function localTrip(a: Stop, b: Stop) {
  const line = km(a, b), factor = line > 20 ? Math.max(a.detour ?? 0, b.detour ?? 0) || 1.45 : 1.35;
  const road = line * factor, speed = road < 5 ? 18 : road < 20 ? 24 : 38;
  return { km: Math.round(road * 10) / 10, mins: road < 0.3 ? 5 : Math.round((road / speed) * 60) + 8 };
}
