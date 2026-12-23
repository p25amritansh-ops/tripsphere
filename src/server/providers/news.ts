import type { Destination } from "@/lib/types";
import { cached, getJson } from "../cache";

export interface NewsItem { title: string; url: string; source: string; date: string; kind: "official" | "news"; place?: string }
const safe = (u: string) => /^https?:\/\//.test(u);
const text = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

/** NDMA's Sachet feed lists alerts as a definition list of links and dates. */
export function parseSachet(html: string): NewsItem[] {
  return [...html.matchAll(/<a href="([^"]*FetchXMLFile[^"]*)">([\s\S]*?)<\/a>[\s\S]*?<span class="comments">([\s\S]*?)<\/span>/g)]
    .map((m) => ({ url: text(m[1]), title: text(m[2]), date: new Date(m[3]).toISOString(), source: "NDMA Sachet", kind: "official" as const })).filter((a) => a.title && safe(a.url));
}

/** Official disaster and weather alerts that mention the destination. */
export async function alertsFor(d: Pick<Destination, "name" | "state" | "station">): Promise<NewsItem[]> {
  const { value } = await cached("sachet:india", 15, async () => {
    const r = await fetch("https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml", { cache: "no-store", signal: AbortSignal.timeout(9000) });
    if (!r.ok) throw new Error(`Sachet returned ${r.status}`);
    const items = parseSachet(await r.text());
    if (!items.length) throw new Error("Sachet feed format changed");
    return items;
  });
  const words = new Set([d.name, d.state, d.station?.name.replace(/ (Jn|City|CSMT)$/, "") ?? d.name].map((w) => w.toLowerCase()));
  const since = Date.now() - 4 * 864e5;
  return value.filter((a) => +new Date(a.date) > since && [...words].some((w) => a.title.toLowerCase().includes(w))).slice(0, 6);
}

const TOPIC = /touris|travel|festival|temple|beach|flight|airport|train|railway|road|highway|weather|rain|cyclone|fog|snow|museum|event|visitor|heritage|landslide|traffic|closed|ferry/i;
/** Recent Indian press coverage through GDELT. */
export async function newsFor(d: Pick<Destination, "name" | "slug">): Promise<NewsItem[]> {
  const { value } = await cached(`gdelt:${d.slug}`, 180, async () => {
    // GDELT rejects quoted phrases under five letters
    const name = d.name.replace(/[^\p{L} ]/gu, ""), q = `${name.length < 5 ? name : `"${name}"`} (tourism OR tourists OR festival OR travel OR weather) sourcecountry:IN sourcelang:english`;
    const r = await getJson<{ articles?: { title: string; url: string; domain: string; seendate: string }[] }>(`https://api.gdeltproject.org/api/v2/doc/doc?${new URLSearchParams({ query: q, mode: "artlist", format: "json", maxrecords: "40", timespan: "14d", sort: "datedesc" })}`, { timeout: 15_000 });
    const seen = new Set<string>();
    return (r.articles ?? []).filter((a) => safe(a.url) && TOPIC.test(a.title) && a.title.toLowerCase().includes(d.name.toLowerCase().split(" ")[0]) && !seen.has(a.title.slice(0, 50)) && seen.add(a.title.slice(0, 50))).slice(0, 8)
      .map((a): NewsItem => ({ title: text(a.title), url: a.url, source: a.domain, kind: "news", date: a.seendate.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, "$1-$2-$3T$4:$5:$6Z") }));
  });
  return value;
}
