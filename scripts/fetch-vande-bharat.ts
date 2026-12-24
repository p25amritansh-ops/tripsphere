/* eslint-disable @typescript-eslint/no-explicit-any -- untyped third-party JSON, checked by the data tests */
// Rebuilds src/data/vande-bharat.json from Wikipedia's service list and route diagrams.
// Run with: npm run data:trains
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const OUT = new URL("../src/data/vande-bharat.json", import.meta.url);
/** Stations the sources lack or put in the wrong town, placed by hand to about a kilometre. */
const HAND: Record<string, [number, number]> = {
  Thane: [19.186, 72.976], "Delhi Cantonment": [28.6, 77.13], Kottayam: [9.595, 76.531], Thrissur: [10.515, 76.208], "Shoranur Junction": [10.761, 76.272], Kasaragod: [12.491, 74.988], Puri: [19.808, 85.838], Dehradun: [30.314, 78.034], Haridwar: [29.947, 78.152],
  Guwahati: [26.182, 91.751], Panvel: [18.989, 73.121], Kankavli: [16.265, 73.708], Thivim: [15.628, 73.862], "Gaya Junction": [24.803, 84.999], "Bhopal Junction": [23.267, 77.413], Betul: [21.903, 77.912], "Sambalpur City": [21.47, 83.97], Tirur: [10.915, 75.922], Naugachia: [25.395, 87.1],
  Namakkal: [11.23, 78.17], "Veraval Junction": [20.913, 70.362], Ajni: [21.122, 79.082], "Chitrakutdham Karwi": [25.21, 80.91], "Anand Junction": [22.561, 72.966], "Mandar Hill": [24.84, 87.03], "Phagwara Junction": [31.22, 75.77],
};
type At = { lat: number; lon: number };
const rad = (d: number) => (d * Math.PI) / 180, km = (a: At, b: At) => 12742 * Math.asin(Math.sqrt(Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2));

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const api = async (p: Record<string, string>) => {
  for (let i = 0; ; i++) {
    const r = await fetch(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", redirects: "1", ...p })}`, { headers: { "User-Agent": "TripSphereData/0.1 (snapshot script)" }, signal: AbortSignal.timeout(30_000) }).catch(() => null);
    if (r?.ok) return ((await r.json()) as any).query;
    if (i > 4) throw new Error(`Wikipedia failed (${r?.status})`);
    await new Promise((f) => setTimeout(f, Math.max(1500 * 2 ** i, 1000 * (Number(r?.headers.get("retry-after")) || 0))));
  }
};
/** Fetches many titles and keys the results by the title that was asked for. */
async function get(titles: string[], p: Record<string, string>) {
  const out = new Map<string, any>();
  for (let i = 0; i < titles.length; i += 20) {
    const some = titles.slice(i, i + 20), q = await api({ ...p, titles: some.join("|") });
    const alias = new Map<string, string>([...(q.normalized ?? []), ...(q.redirects ?? [])].map((r: any) => [r.from, r.to]));
    for (const t of some) { let k = t; while (alias.has(k)) k = alias.get(k)!; const page = q.pages.find((x: any) => x.title === k && !x.missing); if (page) out.set(t, page); }
  }
  return out;
}
const text = (titles: string[]) => get(titles, { prop: "revisions", rvprop: "content", rvslots: "main" }).then((m) => new Map([...m].map(([t, p]) => [t, { title: p.title as string, body: (p.revisions[0].slots.main.content as string).replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "") }])));
const LINK = /\{\{\s*(?:stnlnk|stn|rws)\s*\|([^}|]+)[^}]*\}\}|\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/i;
const station = (s: string) => { const m = s.match(LINK); return m ? { title: m[1] ? `${m[1].trim()} railway station` : m[2].trim(), name: (m[1] ?? m[3] ?? m[2]).replace(/'''?/g, "").replace(/ railway station$/i, "").trim() } : null; };

async function main() {
  const list = [...(await text(["Vande Bharat Express"])).values()][0].body, table = list.slice(list.indexOf("{|"), list.indexOf("\n|}"));
  const titles = [...new Set([...table.matchAll(/\[\[([^|\]]*Vande Bharat (?:Express|Sleeper)[^|\]#]*)/g)].map((m) => m[1].trim()))];
  const pages = await text(titles), map = new Map([...pages].map(([t, p]) => [t, p.body.match(/\|\s*map\s*=\s*\{\{([^}|]+)/)?.[1].trim()]));
  const routes = await text([...map.values()].flatMap((m) => (m ? [`Template:${m}`] : [])));
  const field = (body: string, k: string) => body.match(new RegExp(`\\|\\s*${k}\\s*=[ \\t]*(.*)`))?.[1] ?? "";

  const raw = [...pages].map(([t, { title, body }]) => {
    const route = map.get(t) && routes.get(`Template:${map.get(t)}`)?.body;
    let stops = route
      ? route.split("\n").filter((l) => /BHF|HST/.test(l) && !/border/.test(l)).map((l) => station(l.split("~~").slice(1).join(" ")))
      : [station(field(body, "start")), ...[...body.slice(body.search(/==\s*(Overview|Service|Route|History)/i)).matchAll(/\[\[([^\]|]+ railway station)(?:\|([^\]]+))?\]\]|\{\{stnlnk\|([^}|]+)/g)].map((m) => ({ title: m[1] ?? `${m[3]} railway station`, name: (m[1] ?? m[3]).replace(/ railway station$/, "") })), station(field(body, "end"))];
    stops = stops.filter((s, i) => s && stops.findIndex((x) => x?.title === s.title) === i);
    const time = field(body, "journeytime").match(/(\d+)\s*(?:h|:)[a-z ]*(\d+)?/i), days = body.match(/\|\s*frequency\s*=([\s\S]*?)\n\|/)?.[1] ?? "", except = /except|exclud/i.test(days);
    const named = DAYS.flatMap((d, i) => (new RegExp(d, "i").test(days) ? [i] : []));
    const [up, down] = route?.match(/''(\d{5})''/g)?.map((x) => x.replace(/'/g, "")) ?? [], nums = field(body, "trainnumber").match(/\d{5}/g) ?? [];
    return {
      ends: [station(field(body, "start")), station(field(body, "end"))], up: up ?? nums[0], down: down ?? nums[1], url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`, sleeper: /sleeper/i.test(title) || undefined,
      // Some trains rest on a different day in each direction. Both days are treated as doubtful.
      off: except ? named : named.length ? DAYS.map((_, i) => i).filter((i) => !named.includes(i)) : [],
      km: +(field(body, "distance").match(/(\d[\d,.]*)\s*(?:\||km)/)?.[1].replaceAll(",", "") ?? 0), mins: time ? +time[1] * 60 + +(time[2] ?? 0) : 0, stops: stops as { title: string; name: string }[],
    };
  });
  const where = await get([...new Set(raw.flatMap((r) => [...r.stops, ...r.ends.flatMap((e) => e ?? [])].map((s) => s.title)))], { prop: "coordinates", colimit: "max" }), lost = new Set<string>(), at = new Map<string, At>();
  if (existsSync(OUT)) for (const t of JSON.parse(readFileSync(OUT, "utf8")).trains) for (const s of t.stops) at.set(`${s.name} railway station`, s);
  for (const [t, page] of where) if (page.coordinates?.[0]) at.set(t, page.coordinates[0]);
  for (const [n, [lat, lon]] of Object.entries(HAND)) at.set(`${n} railway station`, { lat, lon });
  // Nominatim allows one request a second.
  for (const t of new Set(raw.flatMap((r) => [...r.stops, ...r.ends.flatMap((e) => e ?? [])].map((s) => s.title)))) if (!at.has(t)) {
    await new Promise((f) => setTimeout(f, 1100));
    const q = t.replace(/ (Junction|Terminal|Terminus)(?= railway)/, ""), r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: "jsonv2", limit: "3", countrycodes: "in" })}`, { headers: { "User-Agent": "TripSphereData/0.1 (snapshot script)" } }).then((x) => x.json() as any).catch(() => []);
    const hit = r.find((x: any) => x.category === "railway"); if (hit) at.set(t, { lat: +hit.lat, lon: +hit.lon });
  }
  const trains = raw.flatMap(({ ends, ...r }) => {
    const place = (list: ({ title: string; name: string } | null)[]) => list.flatMap((x) => x ?? []).flatMap(({ title, name }) => { const c = at.get(title); if (!c) lost.add(title); return c ? [{ name, lat: +c.lat.toFixed(4), lon: +c.lon.toFixed(4) }] : []; });
    let stops = place(r.stops);
    // Route diagrams sometimes leave out a terminus or list it out of order.
    const [first, last] = ends.map((e) => place([e])[0]), length = (l: At[]) => l.slice(1).reduce((sum, s, i) => sum + km(l[i], s), 0);
    if (stops.length > 1 && first && last && km(first, last) > 20) {
      const forward = km(stops[0], first) + km(stops.at(-1)!, last) <= km(stops[0], last) + km(stops.at(-1)!, first), [a, b] = forward ? [first, last] : [last, first];
      if (km(stops[0], a) > 8) stops = [a, ...stops.filter((s) => km(s, a) > 8)];
      if (km(stops.at(-1)!, b) > 8) stops = [...stops.filter((s) => km(s, b) > 8), b];
    }
    // The straight-line path can't be longer than the track, so a stop that makes it so is misplaced.
    while (stops.length > 2 && length(stops) > r.km * 1.02) {
      const [i] = stops.map((_, i) => [i, length(stops.filter((_, j) => j !== i))]).slice(1, -1).sort((x, y) => x[1] - y[1])[0];
      console.warn(`  ! ${r.up}: ${stops[i].name} left out, it doesn't fit the route`); stops = stops.filter((_, j) => j !== i);
    }
    if (length(stops) < r.km * 0.6) console.warn(`  ! ${r.up}: stops cover ${Math.round(length(stops))} of ${r.km} km`);
    const why = !r.up || !r.down ? "numbers" : !r.km ? "distance" : !r.mins ? "time" : stops.length < 2 ? "stops" : "";
    if (why) { console.warn(`  ! ${r.url}: no ${why}`); return []; }
    return [{ ...r, stops }];
  });
  console.log(`${trains.length}/${titles.length} trains, ${trains.reduce((a, t) => a + t.stops.length, 0)} stops. No location for: ${[...lost].join(", ")}`);
  writeFileSync(OUT, JSON.stringify({ source: "https://en.wikipedia.org/wiki/Vande_Bharat_Express", fetchedAt: new Date().toISOString().slice(0, 10), trains }, null, 1));
}
main();
