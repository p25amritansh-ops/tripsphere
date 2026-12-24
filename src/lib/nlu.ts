import type { Tag } from "./types";

const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7 };
const N = `(\\d{1,2}|${Object.keys(NUM).join("|")})`;
export const NUMBER = N;
export const num = (s: string) => NUM[s.toLowerCase()] ?? parseInt(s, 10);
const WORDS: [RegExp, Tag][] = [
  [/beach/i, "beach"], [/adventur|trek|paraglid|raft|ski/i, "adventure"], [/histor|fort|monument|heritage/i, "historical"], [/temple|religio|spiritual|pilgrim/i, "religious"], [/nature|hill|mountain|waterfall/i, "nature"],
  [/romantic|honeymoon|couple/i, "romantic"], [/family|kids|children/i, "family"], [/shop|market/i, "shopping"], [/nightlife|party|clubs/i, "nightlife"], [/food|eat|cuisine/i, "food"], [/museum/i, "museum"], [/viewpoint|sunset|sunrise/i, "viewpoint"],
];
export const tagsIn = (text: string) => [...new Set(WORDS.filter(([re]) => re.test(text)).map(([, tag]) => tag))];
const MONTH = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;

export type Intent = "replan-day" | "compare" | "transport" | "restaurants" | "hotels" | "weather" | "plan" | "suggest" | "destination" | "unknown";
export interface Parsed { intent: Intent; destinations: string[]; origin?: string; days?: number; budget?: number; dayIndex?: number; month?: number; interests: Tag[]; veg: boolean; compact: boolean }

/** Reads a travel request without a language model. `places` maps every known spelling to a slug. */
export function parseRequest(text: string, places: Map<string, string>): Parsed {
  const t = text.toLowerCase();
  const from = t.match(/\bfrom\s+([a-z][a-z .]*?)(?=\s+(?:to|under|for|in|by|on|with|within|below|and|via)\b|[,.?!]|\s*\d|$)/)?.[1]?.trim();
  const found = [...places].map(([name, slug]) => ({ slug, at: t.search(new RegExp(`\\b${name.replaceAll("-", "[ -]")}\\b`)), name })).filter((x) => x.at >= 0 && x.name !== from).sort((a, b) => a.at - b.at || b.name.length - a.name.length);
  const destinations = [...new Set(found.map((x) => x.slug))];
  if (!destinations.length) {
    const other = text.match(/\b(?:to|in|visit|near|reach)\s+([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)?)/)?.[1];
    if (other && !MONTH.test(other)) destinations.push(other);
  }
  const d = t.match(new RegExp(`\\b${N}[\\s-]*(?:days?|nights?)\\b`)), dn = t.match(new RegExp(`\\bday\\s*${N}\\b|\\b${N.replace("\\d{1,2}", "\\d{1,2}(?:st|nd|rd|th)")}\\s+day`));
  const b = t.match(/(?:under|below|within|budget(?:\s+of)?|less than|₹|rs\.?|inr)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakhs?|l)?\b/);
  const budget = b ? Math.round(parseFloat(b[1].replaceAll(",", "")) * (/^(k|t)/.test(b[2] ?? "") ? 1e3 : /^l/.test(b[2] ?? "") ? 1e5 : 1)) : undefined;
  const m = t.match(MONTH)?.[1], month = m ? ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m) + 1 : undefined;
  const interests = tagsIn(t);

  const compact = /\b(less|fewer|reduce|cut|too much|skip|avoid|no)\b.*\b(driv\w*|travel\w*|road|car)|closer together|\bnearby (?:places|sights|stops)/.test(t);
  let intent: Intent = "unknown";
  if (dn && (compact || /replace|change|regenerate|redo|swap|more|different|instead|\brebuild\b/.test(t))) intent = "replan-day";
  else if (destinations.length > 1 && /\b(or|vs|versus|better|compare|which)\b/.test(t)) intent = "compare";
  else if (/restaurant|places to eat|where.*eat|vegetarian|food near|cafe/.test(t)) intent = "restaurants";
  else if (/\bhotels?\b|where.*stay|accommodation|resort|hostel/.test(t)) intent = "hotels";
  else if (/\b(cheapest|fastest|best)\b.*\b(way|route)\b|how (?:do i|to|can i) (?:reach|get|go)|\breach\b|train|flight|\bbus\b/.test(t) && !/\bplan\b/.test(t)) intent = "transport";
  else if (/weather|temperature|rain|climate|best time|when should/.test(t)) intent = "weather";
  else if (destinations.length && (/\bplan\b|itinerary|trip/.test(t) || d)) intent = "plan";
  else if (/suggest|recommend|honeymoon|where should|trip|holiday|vacation/.test(t) && !destinations.length) intent = "suggest";
  else if (destinations.length) intent = "destination";
  return { intent, destinations, origin: from, days: d ? Math.min(14, num(d[1])) : undefined, budget, dayIndex: dn ? num(dn[1] ?? dn[2]) - 1 : undefined, month, interests, compact, veg: /\bveg(?:etarian|an)?\b/.test(t) && !/non[- ]?veg/.test(t) };
}
