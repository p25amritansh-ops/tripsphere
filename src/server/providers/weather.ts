import { addDays, todayIST } from "@/lib/format";
import type { WeatherDay } from "@/lib/types";
import { cached, getJson } from "../cache";

const DAILY = "temperature_2m_max,temperature_2m_min,precipitation_sum";
const host = (kind: "api" | "archive-api") => `https://${process.env.OPEN_METEO_API_KEY ? "customer-" : ""}${kind}.open-meteo.com/v1/${kind === "api" ? "forecast" : "archive"}`;
interface Daily { daily: { time: string[]; temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[]; precipitation_sum: (number | null)[] } }

async function range(kind: "api" | "archive-api", lat: number, lon: number, a: string, b: string) {
  const q = new URLSearchParams({ latitude: lat.toFixed(2), longitude: lon.toFixed(2), daily: DAILY, start_date: a, end_date: b, timezone: "Asia/Kolkata" });
  if (process.env.OPEN_METEO_API_KEY) q.set("apikey", process.env.OPEN_METEO_API_KEY);
  return (await getJson<Daily>(`${host(kind)}?${q}`)).daily;
}

/** Forecast when the dates are close enough, otherwise the average of the same dates in the last three years. */
export async function weatherFor(lat: number, lon: number, start: string, days: number): Promise<{ days: WeatherDay[]; fetchedAt: string }> {
  const end = addDays(start, days - 1), today = todayIST(), forecast = start >= today && end <= addDays(today, 15);
  const { value, fetchedAt } = await cached(`weather:${lat.toFixed(2)},${lon.toFixed(2)}:${start}:${days}:${forecast}`, forecast ? 180 : 60 * 24 * 30, async () => {
    if (forecast) {
      const d = await range("api", lat, lon, start, end);
      return d.time.map((date, i): WeatherDay => ({ date, max: Math.round(d.temperature_2m_max[i]!), min: Math.round(d.temperature_2m_min[i]!), rain: Math.round(d.precipitation_sum[i]!), kind: "live" }));
    }
    const lastFull = Number(today.slice(0, 4)) - 1;
    const years = await Promise.all([0, 1, 2].map((n) => { const from = `${lastFull - n}${start.slice(4).replace("02-29", "02-28")}`; return range("archive-api", lat, lon, from, addDays(from, days - 1)); }));
    return Array.from({ length: days }, (_, i): WeatherDay => {
      const avg = (k: "temperature_2m_max" | "temperature_2m_min" | "precipitation_sum") => { const v = years.map((y) => y[k][i]).filter((x): x is number => x != null); return Math.round(v.reduce((a, b) => a + b, 0) / v.length); };
      return { date: addDays(start, i), max: avg("temperature_2m_max"), min: avg("temperature_2m_min"), rain: avg("precipitation_sum"), kind: "estimate" };
    });
  });
  return { days: value, fetchedAt };
}
