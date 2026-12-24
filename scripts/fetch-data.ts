/* eslint-disable @typescript-eslint/no-explicit-any -- untyped third-party JSON, checked by the data tests */
// Refreshes src/data/snapshot.json from Wikipedia, Wikimedia Commons, OpenStreetMap and Open-Meteo.
// Run with: npm run data:refresh [slug ...]. SKIP_OSM=1 leaves restaurants and hotels as they are,
// ONLY_OSM=1 refreshes nothing else, and ONLY_PHOTOS=1 only looks for photos of sights that have none.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { CURATED } from "../src/data/curated";

const OUT = new URL("../src/data/snapshot.json", import.meta.url);
const HEADERS = { "User-Agent": "TripSphereData/0.1 (snapshot script)" };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

async function json(url: string, init: RequestInit = {}, tries = 6): Promise<any> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { ...init, headers: HEADERS, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    const body = r?.ok ? await r.json().catch(() => null) : null;
    if (body && !body.error) return body; // Wikipedia reports "too busy" with a 200 and an error inside
    if (i >= tries) throw new Error(`${url.slice(0, 90)} failed (${r?.status} ${body?.error?.code ?? ""})`);
    const told = Number(r?.headers.get("retry-after"));
    await sleep(told ? 1000 * (told + 1) : 1500 * 2 ** i);
  }
}
// Wikipedia asks for requests in series, not in parallel.
let line: Promise<unknown> = Promise.resolve();
const wiki = (host: string, p: Record<string, string>): Promise<any> => {
  const next = line.then(() => sleep(1200)).then(() => json(`https://${host}/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...p })}`));
  line = next.catch(() => null);
  return next;
};
const clean = (s = "") => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const fold = (s = "") => s.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase();
// Nominatim allows one request a second, so calls queue behind each other.
let queue: Promise<unknown> = Promise.resolve();
const locate = (q: string, near?: any, deg = 0.6): Promise<any> => {
  const box = near && { bounded: "1", viewbox: [near.longitude - deg, near.latitude + deg, near.longitude + deg, near.latitude - deg].join() };
  const next = queue.then(() => sleep(1100)).then(() => json(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: "jsonv2", limit: "3", countrycodes: "in", ...box })}`))
    .then((r) => r.find((x: any) => !/^(highway|shop|railway|office)$/.test(x.category) && !/hotel|guest_house|hostel/.test(x.type))); // a road or hotel named after a sight is not the sight
  queue = next.catch(() => null);
  return next;
};
const km = (a: any, b: any) => {
  const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 6371;
};

/** Location and picture of the subject of each English Wikipedia article. */
async function wikidata(titles: string[]) {
  const out = new Map<string, { at?: any; file?: string }>();
  for (const c of chunk([...new Set(titles)], 50)) {
    const { entities } = await json(`https://www.wikidata.org/w/api.php?${new URLSearchParams({ action: "wbgetentities", format: "json", sites: "enwiki", titles: c.join("|"), props: "claims|sitelinks", sitefilter: "enwiki" })}`);
    for (const e of Object.values<any>(entities)) {
      const claim = (k: string) => e.claims?.[k]?.[0]?.mainsnak?.datavalue?.value;
      if (e.sitelinks?.enwiki) out.set(e.sitelinks.enwiki.title, { at: claim("P625"), file: claim("P18") });
    }
  }
  return out;
}

async function pages(titles: string[]) {
  const out = new Map<string, any>();
  for (const t of chunk([...new Set(titles)], 20)) {
    const { query } = await wiki("en.wikipedia.org", {
      prop: "coordinates|extracts|pageimages|info", inprop: "url", exintro: "1", explaintext: "1", exsentences: "3", exlimit: "20",
      piprop: "thumbnail|name", pithumbsize: "960", pilimit: "50", colimit: "50", redirects: "1", titles: t.join("|"),
    });
    const alias = new Map<string, string>([...(query.normalized ?? []), ...(query.redirects ?? [])].map((r: any) => [r.from, r.to]));
    for (const title of t) {
      let k = title;
      while (alias.has(k)) k = alias.get(k)!;
      const p = query.pages.find((x: any) => x.title === k && !x.missing && !/\b(may|commonly|usually) (also )?refers? to\b|\bsurname\b/i.test(x.extract?.slice(0, 160) ?? "")); // lists of namesakes don't describe a place
      if (p) out.set(title, p);
    }
  }
  // Many articles carry their location only on Wikidata.
  const lost = [...out.values()].filter((p) => !p.coordinates), facts = await wikidata(lost.map((p) => p.title));
  for (const p of lost) { const at = facts.get(p.title)?.at; if (at) p.coordinates = [{ lat: at.latitude, lon: at.longitude }]; }
  return out;
}

const NOT_PHOTO = /\.(svg|gif)|logo|symbol|emblem|\b(maps?|location|locale|locator)\b|Andaman Islands\.PNG/i;
// Seen by eye: a church for a waterfall, a tree for a church, a waterfall for a palace, a blurred photo.
const WRONG = /Church of South India in Munnar|Zeder vor Bergen|Chitrakote|Pachmarhi Pandav Caves\.jpg|Restaurant/i;
async function credits(files: string[]) {
  const out = new Map<string, any>();
  for (const f of chunk([...new Set(files)], 40)) {
    const { query } = await wiki("commons.wikimedia.org", {
      prop: "imageinfo", iiprop: "extmetadata|url", iiurlwidth: "960", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl", titles: f.map((x) => `File:${x}`).join("|"),
    });
    for (const p of query.pages ?? []) {
      const i = p.imageinfo?.[0];
      if (i && !NOT_PHOTO.test(p.title.replaceAll("_", " ")) && !WRONG.test(p.title)) out.set(p.title.slice(5).replaceAll(" ", "_"), { src: i.thumburl.split("?")[0], author: clean(i.extmetadata?.Artist?.value).slice(0, 80) || "Unknown", license: i.extmetadata?.LicenseShortName?.value ?? "See source", page: i.descriptionurl });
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
const RELOCATE = new Set(["Fontainhas Latin Quarter", "Galtaji", "Shilpgram", "Chikhaldara viewpoints"]);
// OpenStreetMap knows these by another name.
const OSM_NAME: Record<string, string> = {
  "Masroor Rock Temples": "Masroor Rock Carved Temple", "Shiv Khori cave": "Shivkhori", "Snow View Point": "Snow View Nainital", "Patwon Ki Haveli": "Patwa Haveli Jaisalmer", "Sam Sand Dunes": "Sam Jaisalmer", "Longewala War Memorial": "Longewala",
  "Vijaya Vilas Palace": "Vijay Vilas Palace Mandvi", "Betwa cenotaphs and river": "Chhatris Orchha", "Gohar Mahal": "Gauhar Mahal Bhopal", "Kaas Plateau": "Kas Plateau", "Mahabaleshwar Temple": "Old Mahabaleshwar", "Sim's Park": "Sims Park Coonoor",
  "San Thome Basilica": "Santhome Basilica", "Lakkam Falls": "Lakkom Waterfalls", "Udaipur Beach": "Udaypur Beach", "Nongriat root bridges": "Double decker root bridge Nongriat", "Fourteen Gods Temple": "Chaturdash Devta Temple", "Nalanda Archaeological Museum": "Nalanda Museum",
  "Bee Falls": "Bee Fall Pachmarhi", "Avalanche Lake": "Avalanchi reservoir", "Thirupparankundram Temple": "Subramaniya Swami Temple Thirupparankundram", "North Bay Island": "North Bay Port Blair", "Chambal river safari": "Chambal river crocodile safari", "Bhadrakali Temple": "Maa Bhadrakali Mandir",
  "Chikhaldara viewpoints": "Chikhaldara", "Vasudhara Falls": "Vasudhara waterfall", "Barsur temples": "Barsur", "Krishna Temple": "Krishna Temple Hampi", "Sai Baba Samadhi Mandir": "Shirdi Sai Baba Samadhi Mandir",
};
const median = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)];

/** Road length divided by straight-line length, so hill roads get realistic travel times. */
async function detours(centre: any, places: any[]) {
  const far = places.filter((p) => km(centre, p) > 20);
  if (!far.length) return;
  const r = await json(`https://router.project-osrm.org/table/v1/driving/${[centre, ...far].map((p) => `${p.lon},${p.lat}`).join(";")}?sources=0&annotations=distance`);
  far.forEach((p, i) => { const d = r.distances[0][i + 1]; if (d) p.detour = Math.min(3.5, Math.max(1.1, Math.round((d / 1000 / km(centre, p)) * 100) / 100)); });
}

// Words that say what a place is, not which one it is.
const GENERIC = /^(the|and|fort|temple|beach|lake|falls|fall|caves?|museum|palace|park|garden|gardens|hill|hills|point|view|national|wildlife|sanctuary|state|old|city|town|market|bazaar|island|village|waterfall|memorial|house|monastery|church|mosque|dam|river|valley|of|in|at|zoo|mandir)$/;
const words = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z]+/).filter(Boolean);
/** Looks on Wikimedia Commons for a freely licensed photo whose file name names the sight. */
async function findPhotos(db: Record<string, any>, slugs: string[]) {
  // The picture Wikidata gives for the sight comes first: it needs a handful of requests for all of them.
  const bare = slugs.flatMap((s) => db[s]?.attractions ?? []).filter((a: any) => !a.image && /en\.wikipedia\.org/.test(a.url)), title = (a: any) => decodeURIComponent(a.url.split("/wiki/")[1]).replaceAll("_", " ");
  const facts = await wikidata(bare.map(title)), cr = await credits(bare.flatMap((a) => facts.get(title(a))?.file ?? []));
  for (const a of bare) { a.image = cr.get(facts.get(title(a))?.file?.replaceAll(" ", "_") ?? ""); console.log(`${a.image ? "wikidata" : "no file "} ${a.name}`); }
  writeFileSync(OUT, JSON.stringify(db));
  // Then the sight's own category on Commons, and last a search, which is often too busy to answer.
  const names = (a: any, c: any) => [...new Set([a.name, `${a.name}, ${c.name}`, `${a.name} (${c.name})`, `${a.name}, ${c.state}`, ...(/en\.wikipedia/.test(a.url) ? [title(a)] : [])])].map((n) => `Category:${n}`);
  const list = slugs.flatMap((slug) => { const c = CURATED.find((x) => x.slug === slug)!; return (db[slug]?.attractions ?? []).filter((a: any) => !a.image).map((a: any) => ({ a, c })); });
  const real = new Set<string>();
  for (const t of chunk(list.flatMap(({ a, c }) => names(a, c)), 50)) for (const p of (await wiki("commons.wikimedia.org", { titles: t.join("|") })).query?.pages ?? []) if (!p.missing) real.add(p.title);
  for (const { a, c } of list) {
    const key = words(a.name).filter((w) => w.length > 2 && !GENERIC.test(w)), area = [...words(c.name), ...words(c.state), ...words(c.query)].filter((w) => w.length > 3);
    const info = { prop: "imageinfo", iiprop: "extmetadata|url|size|mime", iiurlwidth: "960", iiextmetadatafilter: "Artist|LicenseShortName|ImageDescription|Categories" };
    const pick = (pages: any[] = [], named: boolean) => pages.sort((x, y) => (x.index ?? 0) - (y.index ?? 0)).find((p) => {
      const i = p.imageinfo?.[0], t = words(p.title), text = words(`${p.title} ${clean(i?.extmetadata?.ImageDescription?.value)} ${i?.extmetadata?.Categories?.value ?? ""}`);
      return i?.mime === "image/jpeg" && i.width >= 900 && i.width >= i.height * 0.75 && key.every((w) => text.includes(w)) && (named && !key.length || key.some((w) => t.includes(w))) && area.some((w) => text.includes(w)) && !/\b(map|logo|sign|board|menu|ticket|portrait|selfie|plaque|inscription)\b/i.test(p.title) && !WRONG.test(p.title);
    });
    let hit: any;
    for (const n of names(a, c).filter((x) => real.has(x))) hit ??= pick((await wiki("commons.wikimedia.org", { generator: "categorymembers", gcmtitle: n, gcmtype: "file", gcmlimit: "30", ...info })).query?.pages, true);
    if (!hit && key.length && !process.env.NO_SEARCH) hit = pick((await wiki("commons.wikimedia.org", { generator: "search", gsrnamespace: "6", gsrlimit: "20", gsrsearch: `${a.name} ${c.name.split(" and ")[0]} filetype:bitmap`, ...info }).catch(() => null))?.query?.pages, false);
    if (hit) { const i = hit.imageinfo[0]; a.image = { src: i.thumburl.split("?")[0], author: clean(i.extmetadata?.Artist?.value).slice(0, 80) || "Unknown", license: i.extmetadata?.LicenseShortName?.value ?? "See source", page: i.descriptionurl }; }
    console.log(`${hit ? "photo" : "none "} ${c.slug}: ${a.name}${hit ? ` <- ${hit.title}` : ""}`);
    writeFileSync(OUT, JSON.stringify(db));
  }
}

async function main() {
  const only = process.argv.slice(2);
  const db: Record<string, any> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
  const todo = CURATED.filter((c) => !only.length || only.includes(c.slug));

  if (process.env.ONLY_PHOTOS) return findPhotos(db, todo.map((c) => c.slug));
  const failed: string[] = [];
  if (!process.env.ONLY_OSM) {
  // All titles go in shared batches, which keeps the run inside Wikipedia's anonymous limit.
  const pg = await pages(todo.flatMap((c) => [c.wiki, ...c.picks.map((p) => p[0])]));
  const cr = await credits([...pg.values()].map((p) => p.pageimage).filter(Boolean));
  console.log(`${pg.size} Wikipedia pages`);
  await Promise.all(todo.map((c, n) => (async () => {
    await sleep(n * 400);
    const towns = (await json(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(c.query)}&count=10&countryCode=IN`)).results ?? [];
    const geo = towns.sort((a: any, b: any) => (b.population ?? 0) - (a.population ?? 0)).find((g: any) => fold(g.admin1).endsWith(fold(c.state)) || fold(c.state).startsWith(fold(g.admin1)));
    const img = (p: any) => (p?.thumbnail && cr.has(p.pageimage) ? cr.get(p.pageimage) : undefined); // no credit found means no known licence, so no photo
    const old = db[c.slug];
    const found = await Promise.all(c.picks.map(async ([title, name, tags, mins, slot, indoor]) => {
      const page = pg.get(title), p = c.picks.find((x) => pg.get(x[0]) === page)?.[0] === title ? page : undefined; // two sights sharing one article: only the first is the subject
      if (!p) console.warn(`  ? ${c.slug}: no page called "${title}"`);
      const osm = p?.coordinates && !RELOCATE.has(name) ? null : OSM_NAME[name] ? await locate(OSM_NAME[name], geo, 1.1) : (await locate(`${name.replace(/ (hot springs|and) .*/, "")}, ${c.state}`, geo)) ?? (await locate(`${title.replace(/,.*/, "")}, ${c.query}`, geo)) ?? (geo && await locate(name, geo));
      if (!p?.coordinates && !osm) { console.warn(`  ! ${c.slug}: "${name}" could not be located`); return []; }
      const id = p ? `wp-${p.pageid}` : `osm-${osm.osm_type}-${osm.osm_id}`;
      const before = old?.attractions.find((a: any) => a.id === id) ?? {};
      const { hours, hoursUrl, wheelchair, website, fee, charge } = before;
      return [{
        id, name, tags, mins, slot, indoor: !!indoor, lat: osm ? +osm.lat : p.coordinates[0].lat, lon: osm ? +osm.lon : p.coordinates[0].lon,
        about: p ? clean(p.extract) : undefined, image: img(p) ?? (before.image?.license ? before.image : undefined), url: p?.fullurl ?? `https://www.openstreetmap.org/${osm.osm_type}/${osm.osm_id}`,
        hours, hoursUrl, wheelchair, website, fee, charge,
      }];
    }));
    const all = found.flat(), mid = (l: any[]) => ({ lat: median(l.map((a) => a.lat)), lon: median(l.map((a) => a.lon)) });
    const attractions = all.filter((a) => { const away = km(mid(all), a); if (away > 140) console.warn(`  ! ${c.slug}: "${a.name}" dropped, ${Math.round(away)} km from the centre`); return away <= 140; });
    if (attractions.length < 3) throw new Error(`only ${attractions.length} sights located`);
    const home = pg.get(c.wiki);
    if (!home) throw new Error(`no Wikipedia page called ${c.wiki}`);
    // The town itself is the base when some of the sights are in it. For districts and island groups the middle of the sights is better.
    const at = home.coordinates?.[0], town = at && attractions.some((a) => km(at, a) < 12) && km(at, mid(attractions)) < 60 ? { lat: at.lat, lon: at.lon } : null;
    const centre = c.slug === "lakshadweep" || !town ? mid(attractions) : town;
    await detours(centre, attractions);
    const elevation = geo?.elevation ?? (await json(`https://api.open-meteo.com/v1/elevation?latitude=${centre.lat}&longitude=${centre.lon}`)).elevation[0];
    db[c.slug] = { ...old, fetchedAt: new Date().toISOString().slice(0, 10), ...centre, elevation, about: clean(home.extract), url: home.fullurl, image: img(home), attractions };
    writeFileSync(OUT, JSON.stringify(db));
    console.log(`${c.slug}: ${attractions.length}/${c.picks.length} places, centre ${centre.lat.toFixed(3)},${centre.lon.toFixed(3)}`);
  })().catch((e) => { failed.push(c.slug); console.error(`  X ${c.slug}: ${(e as Error).message}`); })));
  writeFileSync(OUT, JSON.stringify(db));
  await findPhotos(db, todo.filter((c) => !failed.includes(c.slug)).map((c) => c.slug));
  }

  // One Overpass query at a time, six destinations in each: it is a shared public server that is often full.
  for (const group of chunk(process.env.SKIP_OSM ? [] : todo.filter((x) => !failed.includes(x.slug)), 6)) {
    const wide = (d: any) => (d.sparse ? 40_000 : 14_000); // parks and valleys have their stays far from the middle
    const q = `[out:json][timeout:90];${group.map(({ slug }) => {
      const d = db[slug], at = `${wide(d)},${d.lat},${d.lon}`;
      return `nwr["amenity"~"^(restaurant|cafe)$"]["name"]["cuisine"](around:${at});out center tags 350;nwr["tourism"~"^(hotel|guest_house|hostel|resort)$"]["name"](around:${at});out center tags 400;(${d.attractions.map((a: any) => `nwr["opening_hours"]["name"](around:200,${a.lat},${a.lon});`).join("")});out center tags 300;`;
    }).join("")}`;
    let elements: any[] | undefined;
    for (let i = 0; !elements && i < 24; i++) {
      const r = await json(`https://${i % 3 === 2 ? "overpass.private.coffee" : "overpass-api.de"}/api/interpreter`, { method: "POST", body: new URLSearchParams({ data: q }) }, 0).catch(() => null);
      if (r && !r.remark) elements = r.elements; else await sleep(Math.min(20_000, 3000 * (i + 1)));
    }
    if (!elements) { console.warn(`  ! OSM failed: ${group.map((c) => c.slug).join(", ")}`); continue; }
    const seen = new Set<string>(), all = elements.filter((e: any) => (e.lat ?? e.center?.lat) && !seen.has(e.type + e.id) && seen.add(e.type + e.id));
    for (const c of group) {
      const d = db[c.slug];
      const best = (kinds: RegExp, n: number) => all.filter((e: any) => kinds.test(e.tags.tourism ?? e.tags.amenity ?? "")).map(osmPlace)
        .filter((p: any) => km(p, d) <= wide(d) / 1000 + 0.5).sort((a: any, b: any) => richness(b) - richness(a)).slice(0, n);
      d.restaurants = best(/^(restaurant|cafe)$/, 60);
      d.hotels = best(/^(hotel|guest_house|hostel|resort)$/, 60);
      for (const a of d.attractions) {
        const word = a.name.toLowerCase().split(/[\s']+/).find((w: string) => w.length > 4) ?? a.name.toLowerCase();
        const hit = all.find((e: any) => e.tags.opening_hours && !/^(restaurant|cafe|bank|fuel|fast_food)$/.test(e.tags.amenity ?? "") && !e.tags.shop && `${e.tags.name} ${e.tags["name:en"] ?? ""}`.toLowerCase().includes(word) && km(osmPlace(e), a) < 0.3);
        if (hit) Object.assign(a, { hours: hit.tags.opening_hours, hoursUrl: osmPlace(hit).url, wheelchair: hit.tags.wheelchair, website: hit.tags.website, fee: hit.tags.fee, charge: hit.tags.charge });
      }
      console.log(`${c.slug}: ${d.restaurants.length} food, ${d.hotels.length} stays, ${d.attractions.filter((a: any) => a.hours).length} with hours`);
      if (!d.sparse && d.hotels.length < 5) d.sparse = true; // looked at more widely on the next run
    }
    writeFileSync(OUT, JSON.stringify(db));
  }
}
main();
