import snapshot from "@/data/snapshot.json";
import { CURATED, ORIGINS } from "@/data/curated";
import { km } from "@/lib/geo";
import type { Destination, Listing, Place, Point, Slot, Tag } from "@/lib/types";
import { cached, getJson } from "./cache";
import { HttpError } from "./http";

/* eslint-disable @typescript-eslint/no-explicit-any */
const snap = snapshot as unknown as Record<string, any>;
// The sight whose photo represents each destination. Others keep their own Wikipedia photo.
const COVER: Record<string, string> = { visakhapatnam: "Araku Valley", goa: "Palolem Beach", manali: "Solang Valley", delhi: "Humayun's Tomb", jaipur: "Amber Fort", kashmir: "Dal Lake", udaipur: "City Palace, Udaipur" };
/** Drops Wikipedia's bracketed pronunciation and translation notes. */
const plain = (t?: string) => t?.replace(/\s*\((?=[^()]*(?:\[|\/|pronounc|^,|(?:Hindi|Telugu|Konkani|Portuguese|Persian|Rajasthani|Kashmiri|Malayalam|Marathi|Urdu|Sanskrit|Punjabi)[^()]*:))[^()]*\)/gi, "").replace(/\(\s*,[^()]*\)\s*/g, "").replace(/\s*\(\s*\)/g, "").replace(/ {2,}/g, " ");
export const destinations: Destination[] = CURATED.filter((c) => snap[c.slug]).map(({ picks, query, wiki, ...c }) => ({ ...c, ...snap[c.slug], about: plain(snap[c.slug].about)!, attractions: snap[c.slug].attractions.map((a: Place) => ({ ...a, about: plain(a.about) })), image: snap[c.slug].attractions.find((a: Place) => a.name === COVER[c.slug])?.image ?? snap[c.slug].image, curated: true })); // eslint-disable-line @typescript-eslint/no-unused-vars
const bySlug = new Map(destinations.map((d) => [d.slug, d]));
export const slugify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const ALIAS: Record<string, string> = { vizag: "visakhapatnam", vishakhapatnam: "visakhapatnam", "new-delhi": "delhi", bombay: "mumbai", srinagar: "kashmir", gulmarg: "kashmir", kochi: "kerala", cochin: "kerala", munnar: "kerala", panaji: "goa", panjim: "goa", kashi: "varanasi", banaras: "varanasi", benares: "varanasi" };
export const curatedSlug = (s: string) => { const k = slugify(s); return bySlug.has(k) ? k : ALIAS[k]; };

export interface Match extends Point { slug: string; state: string }
// The geocoder only knows current official names.
const RENAMED: Record<string, string> = { pondicherry: "Puducherry", mysore: "Mysuru", bangalore: "Bengaluru", calcutta: "Kolkata", madras: "Chennai", trivandrum: "Thiruvananthapuram", calicut: "Kozhikode", allahabad: "Prayagraj", baroda: "Vadodara", gurgaon: "Gurugram", mangalore: "Mangaluru", coorg: "Madikeri", simla: "Shimla", tanjore: "Thanjavur", trichy: "Tiruchirappalli", alleppey: "Alappuzha", poona: "Pune" };
export async function searchPlaces(input: string): Promise<Match[]> {
  const typed = input.trim().toLowerCase(), old = typed.length > 3 && Object.keys(RENAMED).find((k) => k.startsWith(typed)), q = old ? RENAMED[old] : input.trim();
  const { value } = await cached(`geocode:${q.toLowerCase()}`, 60 * 24 * 30, async () => {
    const r = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: q, count: "10", countryCode: "IN", language: "en" })}`);
    return ((r.results ?? []) as any[]).filter((g) => /^PPL/.test(g.feature_code)).sort((a, b) => (b.population ?? 0) - (a.population ?? 0)).slice(0, 6).map((g): Match => {
      const known = ORIGINS.find((o) => km({ lat: g.latitude, lon: g.longitude }, o) < 25);
      return { name: g.name, state: g.admin1 ?? "India", lat: g.latitude, lon: g.longitude, slug: slugify(g.name), iata: known?.iata, station: known?.station };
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
  const listings = await osmListings(m).catch(() => ({ restaurants: [], hotels: [] }));
  const known = ORIGINS.find((o) => km(m, o) < 25);
  // Wikipedia may resolve a town name to a disambiguation page, so only use text that names the state.
  const about = home[0]?.extract && home[0].extract.includes(m.state) ? home[0] : null;
  return {
    slug: m.slug, name: m.name, state: m.state, tagline: `Discover ${m.name}, ${m.state}`, lat: m.lat, lon: m.lon, about: about?.extract ?? `${m.name} is in ${m.state}, India.`, url: about?.fullurl ?? "https://www.incredibleindia.gov.in/",
    image: image(about) ?? attractions.find((a) => a.image)?.image, fetchedAt: new Date().toISOString().slice(0, 10), curated: false, bestMonths: [], monsoon: [], idealDays: [1, 2], iata: known?.iata,
    station: known?.station ? { code: known.station, name: known.name } : undefined, gettingAround: [], dishes: [], attractions, ...listings,
  };
}

async function osmListings(m: { lat: number; lon: number }) {
  const at = `(around:9000,${m.lat},${m.lon})`;
  const data = `[out:json][timeout:20];nwr["amenity"~"^(restaurant|cafe)$"]["name"]${at};out center tags 120;nwr["tourism"~"^(hotel|guest_house|hostel|resort)$"]["name"]${at};out center tags 120;`;
  const { elements } = await getJson(process.env.OVERPASS_URL ?? "https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data }), timeout: 22_000 });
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
  const slug = curatedSlug(nameOrSlug);
  if (slug) return bySlug.get(slug)!;
  const q = nameOrSlug.replaceAll("-", " ").trim();
  if (q.length < 2 || q.length > 60) return null;
  const [m] = await searchPlaces(q);
  if (!m) return null;
  return (await cached(`dest:v1:${m.slug}:${m.lat.toFixed(2)}`, 60 * 24 * 7, () => discover(m)).catch(() => { throw new HttpError(503, `We couldn't load information about ${m.name} just now. Try again in a minute.`); })).value;
}
