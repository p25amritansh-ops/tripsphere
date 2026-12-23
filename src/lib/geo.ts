export interface LatLon { lat: number; lon: number }

export function km(a: LatLon, b: LatLon) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

interface Stop extends LatLon { detour?: number }
/** Estimated local trip: straight line stretched to road length, at Indian city, highway or hill speeds. */
export function localTrip(a: Stop, b: Stop) {
  const line = km(a, b), factor = line > 20 ? Math.max(a.detour ?? 0, b.detour ?? 0) || 1.45 : 1.35;
  const road = line * factor, speed = road < 5 ? 18 : road < 20 ? 24 : 38;
  return { km: Math.round(road * 10) / 10, mins: road < 0.3 ? 5 : Math.round((road / speed) * 60) + 8 };
}
