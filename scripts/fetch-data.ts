/* eslint-disable @typescript-eslint/no-explicit-any -- untyped third-party JSON, checked by the data tests */
// Refreshes src/data/snapshot.json from Wikipedia, Wikimedia Commons, OpenStreetMap and Open-Meteo.
// Run with: npm run data:refresh [slug ...]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { CURATED } from "../src/data/curated";

const OUT = new URL("../src/data/snapshot.json", import.meta.url);
const HEADERS = { "User-Agent": "TripSphereData/0.1 (snapshot script)" };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

async function json(url: string, init: RequestInit = {}, tries = 6): Promise<any> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { ...init, headers: HEADERS, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (r?.ok) return r.json();
    if (i >= tries) throw new Error(`${url.slice(0, 90)} failed (${r?.status})`);
    await sleep(1500 * 2 ** i);
  }
}
const wiki = (host: string, p: Record<string, string>) =>
  json(`https://${host}/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...p })}`);
const clean = (s = "") => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const fold = (s = "") => s.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase();
// Nominatim allows one request a second, so calls queue behind each other.
let queue: Promise<unknown> = Promise.resolve();
const locate = (q: string): Promise<any> => {
  const next = queue.then(() => sleep(1100)).then(() => json(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: "jsonv2", limit: "1", countrycodes: "in" })}`)).then((r) => r[0]);
  queue = next.catch(() => null);
  return next;
};
const km = (a: any, b: any) => {
  const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 6371;
};

async function pages(titles: string[]) {
  const out = new Map<string, any>();
  for (const t of chunk(titles, 15)) {
    const { query } = await wiki("en.wikipedia.org", {
      prop: "coordinates|extracts|pageimages|info", inprop: "url", exintro: "1", explaintext: "1", exsentences: "3", exlimit: "20",
      piprop: "thumbnail|name", pithumbsize: "960", pilimit: "50", colimit: "50", redirects: "1", titles: t.join("|"),
    });
    const alias = new Map<string, string>([...(query.normalized ?? []), ...(query.redirects ?? [])].map((r: any) => [r.from, r.to]));
    for (const title of t) {
      let k = title;
      while (alias.has(k)) k = alias.get(k)!;
      const p = query.pages.find((x: any) => x.title === k && !x.missing);
      if (p) out.set(title, p);
    }
  }
  return out;
}

async function credits(files: string[]) {
  const out = new Map<string, any>();
  for (const f of chunk([...new Set(files)], 40)) {
    const { query } = await wiki("commons.wikimedia.org", {
      prop: "imageinfo", iiprop: "extmetadata|url", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl", titles: f.map((x) => `File:${x}`).join("|"),
    });
    for (const p of query.pages ?? []) {
      const i = p.imageinfo?.[0];
      if (i) out.set(p.title.slice(5).replaceAll(" ", "_"), { author: clean(i.extmetadata?.Artist?.value).slice(0, 80) || "Unknown", license: i.extmetadata?.LicenseShortName?.value ?? "See source", page: i.descriptionurl });
    }
  }
  return out;
}

const osmPlace = (e: any) => {
  const t = e.tags;
  return {
    id: `osm-${e.type}-${e.id}`, name: t["name:en"] || t.name, lat: e.lat ?? e.center.lat, lon: e.lon ?? e.center.lon,
    kind: t.tourism ?? t.amenity, cuisine: t.cuisine?.replaceAll("_", " ").replaceAll(";", ", "), veg: t["diet:vegetarian"],
    hours: t.opening_hours, phone: t.phone ?? t["contact:phone"], website: t.website ?? t["contact:website"],
    stars: t.stars, wheelchair: t.wheelchair, address: [t["addr:street"], t["addr:suburb"], t["addr:city"]].filter(Boolean).join(", ") || undefined,
    url: `https://www.openstreetmap.org/${e.type}/${e.id}`,
  };
};
// More tags means a mapper has looked harder at the place, so it is more useful to show.
const richness = (p: any) => ["cuisine", "hours", "phone", "website", "stars", "address", "veg"].filter((k) => p[k]).length;

// Wikipedia has a wrong or missing location for these, so OpenStreetMap is used instead.
const RELOCATE = new Set(["Fontainhas Latin Quarter", "Galtaji", "Shilpgram"]);
const median = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)];

/** Road length divided by straight-line length, so hill roads get realistic travel times. */
async function detours(centre: any, places: any[]) {
  const far = places.filter((p) => km(centre, p) > 20);
  if (!far.length) return;
  const r = await json(`https://router.project-osrm.org/table/v1/driving/${[centre, ...far].map((p) => `${p.lon},${p.lat}`).join(";")}?sources=0&annotations=distance`);
  far.forEach((p, i) => { const d = r.distances[0][i + 1]; if (d) p.detour = Math.min(3.5, Math.max(1.1, Math.round((d / 1000 / km(centre, p)) * 100) / 100)); });
}

async function main() {
  const only = process.argv.slice(2);
  const db: Record<string, any> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
  const todo = CURATED.filter((c) => !only.length || only.includes(c.slug));

  await Promise.all(todo.map(async (c, n) => {
    await sleep(n * 400);
    const geo = (await json(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(c.query)}&count=10&countryCode=IN`)).results
      .sort((a: any, b: any) => (b.population ?? 0) - (a.population ?? 0))
      .find((g: any) => fold(g.admin1).endsWith(fold(c.state)));
    if (!geo) throw new Error(`No geocoding match for ${c.query}, ${c.state}`);
    const pg = await pages([c.wiki, ...c.picks.map((p) => p[0])]);
    const cr = await credits([...pg.values()].map((p) => p.pageimage).filter(Boolean));
    const img = (p: any) => (p?.thumbnail ? { src: p.thumbnail.source.split("?")[0], ...cr.get(p.pageimage) } : undefined);
    const old = db[c.slug];
    const found = await Promise.all(c.picks.map(async ([title, name, tags, mins, slot, indoor]) => {
      const p = pg.get(title);
      const osm = p?.coordinates && !RELOCATE.has(name) ? null : (await locate(`${name.replace(/ (hot springs|and) .*/, "")}, ${c.state}`)) ?? (await locate(`${title.replace(/,.*/, "")}, ${c.query}`));
      if (!p?.coordinates && !osm) { console.warn(`  ! ${c.slug}: "${name}" could not be located`); return []; }
      const id = p ? `wp-${p.pageid}` : `osm-${osm.osm_type}-${osm.osm_id}`;
      const before = old?.attractions.find((a: any) => a.id === id) ?? {};
      const { hours, hoursUrl, wheelchair, website, fee, charge } = before;
      return [{
        id, name, tags, mins, slot, indoor: !!indoor, lat: osm ? +osm.lat : p.coordinates[0].lat, lon: osm ? +osm.lon : p.coordinates[0].lon,
        about: p ? clean(p.extract) : undefined, image: img(p), url: p?.fullurl ?? `https://www.openstreetmap.org/${osm.osm_type}/${osm.osm_id}`,
        hours, hoursUrl, wheelchair, website, fee, charge,
      }];
    }));
    const attractions = found.flat();
    // The middle of the sights is a better centre than the geocoder's administrative point.
    const centre = { lat: median(attractions.map((a) => a.lat)), lon: median(attractions.map((a) => a.lon)) };
    for (const a of attractions) if (km(centre, a) > 130) throw new Error(`${c.slug}: ${a.name} is ${Math.round(km(centre, a))} km from the centre. Fix its title or add it to RELOCATE.`);
    await detours(centre, attractions);
    const home = pg.get(c.wiki);
    db[c.slug] = { ...old, fetchedAt: new Date().toISOString().slice(0, 10), ...centre, elevation: geo.elevation, about: clean(home.extract), url: home.fullurl, image: img(home), attractions };
    console.log(`${c.slug}: ${attractions.length}/${c.picks.length} places, centre ${centre.lat.toFixed(3)},${centre.lon.toFixed(3)}`);
  }));

  // One Overpass query at a time: it is a shared public server.
  for (const c of todo) {
    const d = db[c.slug], at = `${d.lat},${d.lon}`;
    const ring = d.attractions.map((a: any) => `nwr["opening_hours"]["name"](around:200,${a.lat},${a.lon});`).join("");
    const q = `[out:json][timeout:50];(nwr["amenity"~"^(restaurant|cafe)$"]["name"]["cuisine"](around:14000,${at});)->.f;.f out center tags 350;(nwr["tourism"~"^(hotel|guest_house|hostel|resort)$"]["name"](around:14000,${at});)->.h;.h out center tags 400;(${ring})->.o;.o out center tags 300;`;
    try {
      const { elements } = await json("https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data: q }) });
      const seen = new Set<string>();
      const all = elements.filter((e: any) => !seen.has(e.type + e.id) && seen.add(e.type + e.id));
      const best = (kinds: RegExp, n: number) => all.filter((e: any) => kinds.test(e.tags.tourism ?? e.tags.amenity ?? "")).map(osmPlace)
        .filter((p: any) => km(p, d) <= 14.5).sort((a: any, b: any) => richness(b) - richness(a)).slice(0, n);
      d.restaurants = best(/^(restaurant|cafe)$/, 60);
      d.hotels = best(/^(hotel|guest_house|hostel|resort)$/, 60);
      for (const a of d.attractions) {
        const word = a.name.toLowerCase().split(/[\s']+/).find((w: string) => w.length > 4) ?? a.name.toLowerCase();
        const hit = all.find((e: any) => e.tags.opening_hours && !/^(restaurant|cafe|bank|fuel|fast_food)$/.test(e.tags.amenity ?? "") && !e.tags.shop && `${e.tags.name} ${e.tags["name:en"] ?? ""}`.toLowerCase().includes(word) && km(osmPlace(e), a) < 0.3);
        if (hit) Object.assign(a, { hours: hit.tags.opening_hours, hoursUrl: osmPlace(hit).url, wheelchair: hit.tags.wheelchair, website: hit.tags.website, fee: hit.tags.fee, charge: hit.tags.charge });
      }
      console.log(`${c.slug}: ${d.restaurants.length} food, ${d.hotels.length} stays, ${d.attractions.filter((a: any) => a.hours).length} with hours`);
    } catch (e) { console.warn(`  ! ${c.slug} OSM: ${(e as Error).message}`); }
    writeFileSync(OUT, JSON.stringify(db, null, 1));
  }
}
main();
