import snapshot from "@/data/snapshot.json";
import { CURATED, ORIGINS } from "@/data/curated";
import { GREETINGS, dish, note, stateInfo } from "@/data/states";
import { km, type LatLon } from "@/lib/geo";
import type { Destination, Listing, Place, Point, Slot, Tag } from "@/lib/types";
import { cached, getJson } from "./cache";
import { HttpError } from "./http";

/* eslint-disable @typescript-eslint/no-explicit-any */
const snap = snapshot as unknown as Record<string, any>;
// The sight whose photo represents each destination. Others keep their own Wikipedia photo.
const COVER: Record<string, string> = { visakhapatnam: "Araku Valley", goa: "Palolem Beach", manali: "Solang Valley", delhi: "Humayun's Tomb", jaipur: "Amber Fort", kashmir: "Dal Lake", udaipur: "City Palace, Udaipur",
  hyderabad: "Charminar", bhopal: "Sanchi Stupa", lucknow: "Bara Imambara", prayagraj: "Khusro Bagh", diu: "St Paul's Church", lonavala: "Lohagad Fort", pune: "Shaniwar Wada", mysuru: "Mysore Palace", bengaluru: "Bengaluru Palace", kolkata: "Victoria Memorial",
  guwahati: "Kamakhya Temple", kurukshetra: "Brahma Sarovar", ranchi: "Hundru Falls", amritsar: "Golden Temple", jaisalmer: "Jaisalmer Fort", chikmagalur: "Kudremukh", thanjavur: "Brihadisvara Temple", munnar: "Pallivasal tea slopes", shillong: "Nohkalikai Falls", nashik: "Trimbakeshwar Temple",
  leh: "Thikse Monastery", ahmedabad: "Adalaj Stepwell", kohima: "Dzukou Valley", agartala: "Ujjayanta Palace", dalhousie: "Khajjiar", imphal: "Loktak Lake", digha: "Mandarmani Beach", kutch: "Vijaya Vilas Palace", andaman: "Radhanagar Beach" };
/** Drops Wikipedia's bracketed pronunciation and translation notes. */
const plain = (t?: string) => t?.replace(/\s*\((?=[^()]*(?:\[|\/|pronounc|^,|(?:Hindi|Telugu|Konkani|Portuguese|Persian|Rajasthani|Kashmiri|Malayalam|Marathi|Urdu|Sanskrit|Punjabi)[^()]*:))[^()]*\)/gi, "").replace(/\(\s*,[^()]*\)\s*/g, "").replace(/\s*\(\s*\)/g, "").replace(/ {2,}/g, " ");
export const destinations: Destination[] = CURATED.filter((c) => snap[c.slug]).map(({ picks, query, wiki, ...c }) => ({ restaurants: [], hotels: [], ...c, ...snap[c.slug], about: plain(snap[c.slug].about)!, attractions: snap[c.slug].attractions.map((a: Place) => ({ ...a, about: plain(a.about) })), image: snap[c.slug].attractions.find((a: Place) => a.name === COVER[c.slug])?.image ?? snap[c.slug].image ?? snap[c.slug].attractions.find((a: Place) => a.image)?.image, curated: true })); // eslint-disable-line @typescript-eslint/no-unused-vars
const bySlug = new Map(destinations.map((d) => [d.slug, d]));
export const slugify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const ALIAS: Record<string, string> = { vizag: "visakhapatnam", vishakhapatnam: "visakhapatnam", "new-delhi": "delhi", bombay: "mumbai", srinagar: "kashmir", gulmarg: "kashmir", pahalgam: "kashmir", kochi: "kerala", cochin: "kerala", panaji: "goa", panjim: "goa", kashi: "varanasi", banaras: "varanasi", benares: "varanasi", simla: "shimla", dharamsala: "dharamshala", "mcleod-ganj": "dharamshala", mcleodganj: "dharamshala", "spiti-valley": "spiti", kaza: "spiti", haridwar: "rishikesh", dehradun: "mussoorie", badrinath: "auli", joshimath: "auli", corbett: "jim-corbett", ramnagar: "jim-corbett", ladakh: "leh", "leh-ladakh": "leh", jammu: "katra", "vaishno-devi": "katra", vrindavan: "mathura", allahabad: "prayagraj", ajmer: "pushkar", "sawai-madhopur": "ranthambore", ranthambhore: "ranthambore", "rann-of-kutch": "kutch", bhuj: "kutch", somnath: "gir", veraval: "gir", vadodara: "statue-of-unity", kevadia: "statue-of-unity", indore: "ujjain", omkareshwar: "ujjain", jhansi: "orchha", bhedaghat: "jabalpur", sanchi: "bhopal", bastar: "jagdalpur", panchgani: "mahabaleshwar", khandala: "lonavala", ajanta: "aurangabad", ellora: "aurangabad", "chhatrapati-sambhajinagar": "aurangabad", trimbakeshwar: "nashik", ratnagiri: "ganpatipule", ramtek: "nagpur", madikeri: "coorg", kodagu: "coorg", mysore: "mysuru", murudeshwar: "gokarna", chikkamagaluru: "chikmagalur", bangalore: "bengaluru", pattadakal: "badami", aihole: "badami", hosapete: "hampi", hospet: "hampi", udagamandalam: "ooty", coonoor: "ooty", mamallapuram: "mahabalipuram", kanchipuram: "mahabalipuram", tanjore: "thanjavur", kumbakonam: "thanjavur", pondicherry: "puducherry", auroville: "puducherry", alleppey: "alappuzha", kumarakom: "alappuzha", kalpetta: "wayanad", kovalam: "thiruvananthapuram", varkala: "thiruvananthapuram", trivandrum: "thiruvananthapuram", secunderabad: "hyderabad", tirumala: "tirupati", bhubaneswar: "puri", konark: "puri", calcutta: "kolkata", madras: "chennai", mandarmani: "digha", cherrapunji: "shillong", cherrapunjee: "shillong", sohra: "shillong", loktak: "imphal", gaya: "bodh-gaya", rajgir: "bodh-gaya", nalanda: "bodh-gaya", "port-blair": "andaman", havelock: "andaman", "andaman-islands": "andaman", agatti: "lakshadweep", kavaratti: "lakshadweep" };
export const curatedSlug = (s: string) => { const k = slugify(s); return bySlug.has(k) ? k : ALIAS[k]; };

/** Many Indian towns share a name, so a town outside our own list carries its position in its short name, such as bilaspur_31.33_76.76. */
const townSlug = (name: string, at: LatLon) => { const own = curatedSlug(name); return own && km(bySlug.get(own)!, at) < 150 ? own : `${slugify(name)}_${at.lat.toFixed(2)}_${at.lon.toFixed(2)}`; };

export interface Match extends Point { slug: string; state: string }
// The geocoder only knows current official names.
const RENAMED: Record<string, string> = { pondicherry: "Puducherry", mysore: "Mysuru", bangalore: "Bengaluru", calcutta: "Kolkata", madras: "Chennai", trivandrum: "Thiruvananthapuram", calicut: "Kozhikode", allahabad: "Prayagraj", baroda: "Vadodara", gurgaon: "Gurugram", mangalore: "Mangaluru", coorg: "Madikeri", simla: "Shimla", tanjore: "Thanjavur", trichy: "Tiruchirappalli", alleppey: "Alappuzha", poona: "Pune" };
export async function searchPlaces(input: string, count = 10): Promise<Match[]> {
  const typed = input.trim().toLowerCase(), old = typed.length > 3 && Object.keys(RENAMED).find((k) => k.startsWith(typed)), q = old ? RENAMED[old] : input.trim();
  const { value } = await cached(`geocode:v2:${count}:${q.toLowerCase()}`, 60 * 24 * 30, async () => {
    const r = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: q, count: String(count), countryCode: "IN", language: "en" })}`);
    return ((r.results ?? []) as any[]).filter((g) => /^PPL/.test(g.feature_code)).sort((a, b) => (b.population ?? 0) - (a.population ?? 0)).map((g): Match => {
      const known = ORIGINS.find((o) => km({ lat: g.latitude, lon: g.longitude }, o) < 25);
      return { name: g.name, state: g.admin1 ?? "India", lat: g.latitude, lon: g.longitude, slug: townSlug(g.name, { lat: g.latitude, lon: g.longitude }), iata: known?.iata, station: known?.station };
    });
  });
  return value;
}

const KINDS: [RegExp, Tag[], number, Slot, boolean?][] = [
  [/\b(museum|gallery|planetarium)\b/i, ["museum", "family"], 75, "afternoon", true],
  [/\bbeach\b/i, ["beach", "family", "romantic"], 90, "evening"],
  [/\b(fort|palace|monument|tomb|mausoleum|ruins|archaeological|haveli|memorial|stupa|stepwell)\b/i, ["historical", "family"], 75, "morning"],
  [/\b(temple|mandir|mosque|masjid|church|cathedral|basilica|gurdwara|dargah|monastery|shrine|math|ashram)\b/i, ["religious", "historical"], 50, "morning"],
  [/\b(waterfall|falls|lake|national park|sanctuary|garden|gardens|zoo|park|hill|valley|caves?|island|dam)\b/i, ["nature", "family"], 90, "morning"],
  [/\b(viewpoint|lighthouse|ghat)\b/i, ["viewpoint", "romantic"], 45, "evening"],
  [/\b(market|bazaar)\b/i, ["shopping", "food"], 60, "evening"],
];
const NOT = /\b(school|college|university|station|hospital|company|constituency|village|district|railway|election|person|politician|film|airport|taluk|tehsil|neighbou?rhood|suburb|industrial|dynasty|festival|club|stadium)\b/i;

async function discover(m: Match): Promise<Destination> {
  const local = stateInfo(m.state);
  const wiki = (p: Record<string, string>) => getJson(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...p })}`);
  const near = await wiki({ generator: "geosearch", ggscoord: `${m.lat}|${m.lon}`, ggsradius: "10000", ggslimit: "100", prop: "coordinates|description|info", colimit: "100" });
  const picks = ((near.query?.pages ?? []) as any[]).flatMap((p) => {
    const label = `${p.title} ${p.description ?? ""}`, kind = !NOT.test(label) && KINDS.find(([re]) => re.test(label));
    return kind && p.coordinates ? [{ p, kind }] : [];
  }).sort((a, b) => b.p.length - a.p.length).slice(0, 18);
  const detail = async (titles: string[]) => titles.length ? ((await wiki({ prop: "extracts|pageimages|info", inprop: "url", exintro: "1", explaintext: "1", exsentences: "3", exlimit: "20", piprop: "thumbnail|name", pilimit: "20", pithumbsize: "960", redirects: "1", titles: titles.join("|") })).query.pages as any[]) : [];
  const [home, info] = await Promise.all([detail([m.name]), detail(picks.map((x) => x.p.title))]);
  const image = (p: any) => p?.thumbnail ? { src: p.thumbnail.source.split("?")[0], page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.pageimage)}` } : undefined;
  const attractions = picks.map(({ p, kind: [, tags, mins, slot, indoor] }): Place => {
    const x = info.find((i) => i.pageid === p.pageid);
    return { id: `wp-${p.pageid}`, name: p.title.replace(/,.*$/, ""), tags, mins, slot, indoor: !!indoor, lat: p.coordinates[0].lat, lon: p.coordinates[0].lon, about: x?.extract, image: image(x), url: x?.fullurl ?? `https://en.wikipedia.org/?curid=${p.pageid}` };
  });
  const known = ORIGINS.find((o) => km(m, o) < 25);
  // Wikipedia may resolve a town name to a disambiguation page, so only use text that names the state.
  const about = home[0]?.extract && home[0].extract.includes(m.state) ? home[0] : null;
  return {
    slug: m.slug, name: m.name, state: m.state, tagline: `Discover ${m.name}, ${m.state}`, lat: m.lat, lon: m.lon, about: about?.extract ?? `${m.name} is in ${m.state}, India.`, url: about?.fullurl ?? "https://www.incredibleindia.gov.in/",
    image: image(about) ?? attractions.find((a) => a.image)?.image, fetchedAt: new Date().toISOString().slice(0, 10), curated: false, bestMonths: [], monsoon: [], idealDays: [1, 2], iata: known?.iata,
    station: known?.station ? { code: known.station, name: known.name } : undefined, gettingAround: [], dishes: (local?.eat ?? []).map(dish), famous: (local?.famous ?? []).map(note), greeting: GREETINGS[local?.hi ?? "hindi"], attractions, restaurants: [], hotels: [],
  };
}

async function osmListings(m: { lat: number; lon: number }) {
  const at = `(around:9000,${m.lat},${m.lon})`;
  const data = `[out:json][timeout:20];nwr["amenity"~"^(restaurant|cafe)$"]["name"]${at};out center tags 120;nwr["tourism"~"^(hotel|guest_house|hostel|resort)$"]["name"]${at};out center tags 120;`;
  const ask = (url: string, timeout: number) => getJson(url, { method: "POST", body: new URLSearchParams({ data }), timeout });
  const { elements } = process.env.OVERPASS_URL ? await ask(process.env.OVERPASS_URL, 22_000) : await ask("https://overpass-api.de/api/interpreter", 11_000).catch(() => ask("https://overpass.private.coffee/api/interpreter", 11_000));
  const all = (elements as any[]).map((e): Listing => ({
    id: `osm-${e.type}-${e.id}`, name: e.tags["name:en"] ?? e.tags.name, lat: e.lat ?? e.center.lat, lon: e.lon ?? e.center.lon, kind: e.tags.tourism ?? e.tags.amenity, cuisine: e.tags.cuisine?.replaceAll("_", " ").replaceAll(";", ", "), veg: e.tags["diet:vegetarian"],
    hours: e.tags.opening_hours, phone: e.tags.phone, website: e.tags.website, stars: e.tags.stars, url: `https://www.openstreetmap.org/${e.type}/${e.id}`,
  }));
  const rich = (l: Listing) => [l.cuisine, l.hours, l.phone, l.website, l.stars].filter(Boolean).length;
  const pick = (re: RegExp) => all.filter((l) => re.test(l.kind)).sort((a, b) => rich(b) - rich(a)).slice(0, 40);
  return { restaurants: pick(/restaurant|cafe/), hotels: pick(/hotel|guest_house|hostel|resort/) };
}

/** Curated destinations come from the bundled snapshot. Any other Indian town is assembled live and cached for a week. */
export async function getDestination(nameOrSlug: string): Promise<Destination | null> {
  const [, name = nameOrSlug, lat, lon] = nameOrSlug.match(/^(.+)_(\d+\.\d\d)_(\d+\.\d\d)$/) ?? [], slug = lat ? undefined : curatedSlug(name);
  if (slug) return bySlug.get(slug)!;
  const q = name.replaceAll("-", " ").trim();
  if (q.length < 2 || q.length > 60) return null;
  const at = { lat: +lat, lon: +lon }, [m] = lat ? (await searchPlaces(q, 100)).filter((x) => km(x, at) < 5).sort((a, b) => km(a, at) - km(b, at)) : await searchPlaces(q);
  if (!m) return null;
  if (bySlug.has(m.slug)) return bySlug.get(m.slug)!;
  // Listings are cached apart from the guide, so a busy map server is asked again next time instead of leaving a town with no stays.
  const [guide, listings] = await Promise.all([
    cached(`dest:v2:${m.slug}`, 60 * 24 * 7, () => discover(m)).catch(() => { throw new HttpError(503, `We couldn't load information about ${m.name} just now. Try again in a minute.`); }),
    cached(`osm:v1:${m.slug}`, 60 * 24 * 7, () => osmListings(m)).then((r) => r.value, () => ({ restaurants: [], hotels: [] })),
  ]);
  return { ...guide.value, ...listings };
}
