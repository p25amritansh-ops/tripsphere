import { km, type LatLon } from "@/lib/geo";
import type { Road } from "@/lib/transport";
import { cached, getJson } from "../cache";

const BASE = () => process.env.OSRM_URL ?? "https://router.project-osrm.org"; // the public demo server is for light use only

export async function roads(a: LatLon, b: LatLon): Promise<Road[]> {
  try {
    const p = (x: LatLon) => `${x.lon.toFixed(4)},${x.lat.toFixed(4)}`;
    const { value } = await cached(`osrm:${p(a)};${p(b)}`, 60 * 24 * 30, async () => {
      const r = await getJson(`${BASE()}/route/v1/driving/${p(a)};${p(b)}?overview=false&alternatives=2`);
      if (r.code !== "Ok" || !r.routes.length) throw new Error(`no route (${r.code})`);
      return (r.routes as { distance: number; duration: number }[]).map((x) => ({ km: x.distance / 1000, mins: x.duration / 60, measured: true }));
    });
    return value;
  } catch {
    const d = km(a, b) * 1.3;
    return [{ km: d, mins: (d / 58) * 60, measured: false }];
  }
}

/** Road geometry through a day's stops, for the map. */
export async function routeLine(points: LatLon[]): Promise<[number, number][] | null> {
  const path = points.map((p) => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  return cached(`osrm-line:${path}`, 60 * 24 * 30, async () => {
    const r = await getJson(`${BASE()}/route/v1/driving/${path}?overview=simplified&geometries=geojson`);
    if (r.code !== "Ok") throw new Error("no route");
    return r.routes[0].geometry.coordinates as [number, number][];
  }).then((c) => c.value, () => null);
}
