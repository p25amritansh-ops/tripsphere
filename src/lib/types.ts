import { z } from "zod";
import type { Tag, Slot } from "@/data/curated";
import type { Greeting } from "@/data/states";
export type { Tag, Slot };

/** Where a value comes from. Shown to users as a signal lamp on every price and fact. */
export type Provenance = "live" | "estimate" | "snapshot" | "test";

export interface Photo { src: string; author?: string; license?: string; page?: string }
export interface Place {
  id: string; name: string; tags: Tag[]; mins: number; slot: Slot; indoor: boolean; lat: number; lon: number;
  about?: string; image?: Photo; url: string; hours?: string; hoursUrl?: string; wheelchair?: string; website?: string; fee?: string; charge?: string;
  detour?: number; // road length / straight line, for places outside the city
}
export interface Listing {
  id: string; name: string; lat: number; lon: number; kind: string; url: string; cuisine?: string; veg?: string; hours?: string;
  phone?: string; website?: string; stars?: string; wheelchair?: string; address?: string;
}
export interface Hotel extends Listing {
  pricePerNight?: number; priceSource?: string; priceKind?: Provenance; fetchedAt?: string;
  rating?: number; reviews?: number; ratingSource?: string; breakfast?: boolean; refundable?: boolean; image?: string;
}
export interface Destination {
  slug: string; name: string; hindi?: string; local?: string; state: string; tagline: string; lat: number; lon: number; elevation?: number;
  about: string; url: string; image?: Photo; fetchedAt: string; curated: boolean;
  bestMonths: number[]; monsoon: number[]; idealDays: [number, number]; iata?: string; airportNote?: string;
  station?: { code: string; name: string }; stationNote?: string; gettingAround: string[];
  seasons?: { winter: string; summer: string; monsoon: string }; dishes: { name: string; veg: boolean; note: string }[]; famous: { name: string; note: string }[]; greeting: Greeting;
  attractions: Place[]; restaurants: Listing[]; hotels: Listing[];
}
export interface WeatherDay { date: string; max: number; min: number; rain: number; kind: "live" | "estimate" }

export const TAGS = ["beach", "historical", "museum", "religious", "viewpoint", "nature", "adventure", "shopping", "family", "nightlife", "romantic", "food"] as const;
export const STYLES = ["budget", "balanced", "premium"] as const;
export type Style = (typeof STYLES)[number];

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !isNaN(+new Date(s)), "Enter a valid date");
const minuteOfDay = z.number().int().min(0).max(1439);
export const pointSchema = z.object({
  name: z.string().trim().min(2).max(80), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180),
  iata: z.string().length(3).optional(), station: z.string().max(6).optional(),
});
export type Point = z.infer<typeof pointSchema>;

export const inputsSchema = z.object({
  origin: pointSchema,
  destination: z.string().trim().min(2).max(80), // curated slug or place name
  start: isoDate,
  days: z.number().int().min(1).max(14),
  adults: z.number().int().min(1).max(12),
  children: z.number().int().min(0).max(8),
  rooms: z.number().int().min(1).max(8),
  budget: z.number().int().min(500).max(1_000_000).optional(), // per person
  style: z.enum(STYLES),
  interests: z.array(z.enum(TAGS)).max(12),
  pace: z.enum(["relaxed", "balanced", "packed"]),
  food: z.enum(["any", "veg"]),
  arriveAt: minuteOfDay,
  leaveAt: minuteOfDay,
});
export type Inputs = z.infer<typeof inputsSchema>;

// Shared plans are shown to other people, so every link in one must be plain https.
const httpsUrl = z.string().max(500).regex(/^https:\/\//);
const photoSchema = z.object({ src: httpsUrl, author: z.string().max(300).optional(), license: z.string().max(80).optional(), page: httpsUrl.optional() });
const hotelSchema = z.object({
  id: z.string().max(120), name: z.string().max(200), lat: z.number(), lon: z.number(), kind: z.string().max(60), url: httpsUrl, website: z.string().max(500).regex(/^https?:\/\//).optional().catch(undefined), image: httpsUrl.optional().catch(undefined),
  cuisine: z.string().max(300).optional(), veg: z.string().max(40).optional(), hours: z.string().max(300).optional(), phone: z.string().max(200).optional(), stars: z.string().max(20).optional(), wheelchair: z.string().max(40).optional(), address: z.string().max(300).optional(),
  pricePerNight: z.number().min(0).optional(), priceSource: z.string().max(80).optional(), priceKind: z.enum(["live", "estimate", "snapshot", "test"]).optional(), fetchedAt: z.string().max(40).optional(),
  rating: z.number().optional(), reviews: z.number().optional(), ratingSource: z.string().max(80).optional(), breakfast: z.boolean().optional(), refundable: z.boolean().optional(),
});

const activitySchema = z.object({
  id: z.string().max(80), kind: z.enum(["arrive", "sight", "meal", "depart", "custom"]), title: z.string().min(1).max(160),
  placeId: z.string().max(80).optional(), lat: z.number().optional(), lon: z.number().optional(),
  mins: z.number().int().min(5).max(900), detour: z.number().min(1).max(4).optional(), notBefore: minuteOfDay.optional(), hours: z.string().max(300).optional(), usual: z.string().max(20).optional(), // assumed, when the real hours are unknown
  note: z.string().max(400).optional(), url: httpsUrl.optional(), indoor: z.boolean().optional(), paid: z.boolean().optional(),
  start: z.number(), travel: z.object({ km: z.number(), mins: z.number() }).nullable(), warn: z.string().max(200).optional(),
});
export type Activity = z.infer<typeof activitySchema>;
const daySchema = z.object({ date: isoDate, items: z.array(activitySchema).max(30) });
export type Day = z.infer<typeof daySchema>;

const linkSchema = z.object({ label: z.string(), url: z.url({ protocol: /^https$/ }) });
const optionSchema = z.object({
  id: z.string(), mode: z.enum(["train", "flight", "bus", "car", "cab", "selfdrive", "bike"]), title: z.string(), detail: z.string(),
  low: z.number(), high: z.number(), unit: z.enum(["person", "vehicle"]), mins: z.number(), km: z.number(), kind: z.enum(["live", "estimate", "snapshot", "test"]),
  source: z.string(), fetchedAt: z.string().optional(), links: z.array(linkSchema),
  flight: z.object({ airline: z.string(), number: z.string(), depart: z.string(), arrive: z.string(), stops: z.number(), baggage: z.string().optional(), refundable: z.boolean().optional() }).optional(),
});
export type TransportOption = z.infer<typeof optionSchema>;
export type Mode = TransportOption["mode"];

export const planSchema = z.object({
  version: z.literal(1),
  inputs: inputsSchema,
  destination: z.object({ slug: z.string(), name: z.string(), state: z.string(), lat: z.number(), lon: z.number(), image: photoSchema.optional() }),
  transport: z.array(optionSchema).max(60),
  transportId: z.string(),
  hotel: hotelSchema.nullable(),
  weather: z.array(z.object({ date: z.string(), max: z.number(), min: z.number(), rain: z.number(), kind: z.enum(["live", "estimate"]) })),
  days: z.array(daySchema).min(1).max(14),
  notes: z.array(z.string()).max(20),
  overrides: z.record(z.string(), z.number().min(0).max(10_000_000)),
  createdAt: z.string(),
});
export type Plan = Omit<z.infer<typeof planSchema>, "hotel" | "destination"> & {
  hotel: Hotel | null; destination: { slug: string; name: string; state: string; lat: number; lon: number; image?: Photo };
};
