"use client";
import { Check, ExternalLink, List, Map as MapIcon, Phone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { SPEND } from "@/lib/budget";
import { clsx } from "@/lib/clsx";
import { addDays, inr, stamp } from "@/lib/format";
import { km, type LatLon } from "@/lib/geo";
import { nightlyOf, scoreHotel } from "@/lib/hotels";
import { phoneOf } from "@/lib/phone";
import type { Hotel, Style } from "@/lib/types";
import { SaveButton } from "./save-button";
import { TripMap } from "./map";
import { Empty, Lamp, Notice } from "./ui";

export interface HotelData { hotels: Hotel[]; error?: string; livePrices: boolean; centre: LatLon; destination: { slug: string; name: string; fetchedAt: string }; sights: (LatLon & { id: string; name: string; tags: string[] })[] }
const web = (s?: string) => (s && /^https?:\/\//.test(s) ? s : undefined);
const unknown = <span className="text-soft">Not listed</span>;

export function HotelList({ data, start, nights, adults, rooms, style, chosen, onChoose }: { data: HotelData; start: string; nights: number; adults: number; rooms: number; style: Style; chosen?: string; onChoose?: (h: Hotel) => void }) {
  const [kind, setKind] = useState("all"), [sort, setSort] = useState("score"), [compare, setCompare] = useState<string[]>([]), [max, setMax] = useState(""), [map, setMap] = useState(false), [sel, setSel] = useState<string | null>(null), [n, setN] = useState(12);
  const ranked = useMemo(() => data.hotels.map((h) => ({ h, ...scoreHotel(h, { centre: data.centre, nightly: SPEND[style].room }) })), [data, style]);
  const priced = ranked.some((r) => r.h.pricePerNight);
  const shown = ranked.filter((r) => (kind === "all" || r.h.kind === kind) && (!max || !r.h.pricePerNight || r.h.pricePerNight <= +max)).sort((a, b) => (sort === "near" ? a.away - b.away : sort === "price" ? (a.h.pricePerNight ?? 1e9) - (b.h.pricePerNight ?? 1e9) : b.score - a.score));
  const picks = compare.flatMap((id) => ranked.find((r) => r.h.id === id) ?? []), place = data.destination.name, end = addDays(start, Math.max(1, nights));
  const sites = [
    { label: "Google Hotels", hint: "Compares prices from many sites", url: `https://www.google.com/travel/search?q=${encodeURIComponent(`hotels in ${place}, India`)}` },
    { label: "Booking.com", hint: "Your dates are filled in", url: `https://www.booking.com/searchresults.html?${new URLSearchParams({ ss: place, checkin: start, checkout: end, group_adults: String(adults), no_rooms: String(rooms) })}` },
    { label: "Airbnb", hint: "Homes, with your dates filled in", url: `https://www.airbnb.co.in/s/${encodeURIComponent(place)}/homes?${new URLSearchParams({ checkin: start, checkout: end, adults: String(adults) })}` },
    { label: "Google Maps", hint: "Hotels on a map, with reviews", url: `https://www.google.com/maps/search/${encodeURIComponent(`hotels in ${place}, India`)}` },
    { label: "MakeMyTrip", hint: "Search for the city there", url: "https://www.makemytrip.com/hotels/" },
    { label: "Agoda", hint: "Search for the city there", url: "https://www.agoda.com/en-in/" },
  ];
  const nearest = (h: Hotel) => [...data.sights].sort((a, b) => km(h, a) - km(h, b))[0];
  const kinds = [...new Set(data.hotels.map((h) => h.kind))];
  return (
    <div className="space-y-5">
      {data.error && <Notice kind="wait">{data.error}</Notice>}
      <section aria-labelledby="book"><h3 id="book" className="text-2xl">See prices and book</h3>
        <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{sites.map((s) => <li key={s.url}><a className="flex h-full flex-col rounded-xl border-2 border-ink bg-white px-4 py-3 hover:bg-board" href={s.url} target="_blank" rel="noopener noreferrer"><span className="flex items-center justify-between gap-2 text-lg font-semibold">{s.label}<ExternalLink aria-hidden className="size-4 shrink-0" /></span><span className="small">{s.hint}</span></a></li>)}</ul>
        <p className="small mt-2">These open other companies&apos; websites. TripSphere isn&apos;t paid for these links.</p>
      </section>
      <Notice>{data.livePrices ? "Priced rooms come from LiteAPI. Places marked Listed are from OpenStreetMap and have no verified price." : "These places are listed in OpenStreetMap, which has no prices, availability or ratings."} Use “Prices” on a stay to look it up on Google.</Notice>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Type of stay" className="field w-auto capitalize" value={kind} onChange={(e) => setKind(e.target.value)}><option value="all">All stays</option>{kinds.map((k) => <option key={k} value={k}>{k.replace("_", " ")}</option>)}</select>
        <select aria-label="Sort by" className="field w-auto" value={sort} onChange={(e) => setSort(e.target.value)}><option value="score">Best match</option><option value="near">Closest to sights</option>{priced && <option value="price">Lowest price</option>}</select>
        {priced && <input aria-label="Maximum price per night in rupees" type="number" className="field w-40" placeholder="Max ₹ a night" value={max} onChange={(e) => setMax(e.target.value)} />}
        <button type="button" className="chip" aria-pressed={map} onClick={() => setMap(!map)}>{map ? <List aria-hidden className="size-4" /> : <MapIcon aria-hidden className="size-4" />}{map ? "Hide map" : "Show map"}</button>
      </div>
      {map && <TripMap className="h-96" pins={[...shown.slice(0, 40).map(({ h }) => ({ id: h.id, lat: h.lat, lon: h.lon, label: h.name, kind: "stay" as const })), ...data.sights.filter((s) => km(s, data.centre) < 25).map((s) => ({ id: s.id, lat: s.lat, lon: s.lon, label: s.name, kind: "sight" as const }))]} selected={sel} onSelect={setSel} />}
      <AnimatePresence initial={false}>
        {picks.length > 1 && (
          <motion.section aria-label="Compare stays" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="overflow-x-auto rounded-xl border border-ink">
              <table className="w-full min-w-[34rem] text-left [&_td]:border-t [&_td]:border-line [&_td]:px-4 [&_td]:py-2.5 [&_th]:px-4 [&_th]:py-2.5">
                <thead className="bg-board"><tr><th scope="col">Compare</th>{picks.map(({ h }) => <th scope="col" key={h.id}>{h.name}</th>)}</tr></thead>
                <tbody>
                  {([
                    ["Match score", (r) => <b className="num">{r.score}/100</b>], ["Price a night", (r) => (r.h.pricePerNight ? <span className="num">{inr(r.h.pricePerNight)} <Lamp kind={r.h.priceKind ?? "live"} /></span> : unknown)],
                    ["Rating", (r) => (r.h.rating ? `${r.h.rating}/10, ${r.h.ratingSource}` : unknown)], ["From sights", (r) => `${r.away.toFixed(1)} km`], ["Nearest sight", (r) => nearest(r.h)?.name ?? unknown], ["Stars", (r) => r.h.stars ?? unknown],
                    ["Breakfast", (r) => (r.h.breakfast == null ? unknown : r.h.breakfast ? "Included" : "Not included")], ["Cancellation", (r) => (r.h.refundable == null ? unknown : r.h.refundable ? "Free cancellation" : "Non-refundable")],
                  ] as [string, (r: (typeof picks)[number]) => React.ReactNode][]).map(([label, cell]) => <tr key={label}><th scope="row" className="border-t border-line font-medium">{label}</th>{picks.map((r) => <td key={r.h.id}>{cell(r)}</td>)}</tr>)}
                </tbody>
              </table>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
      {!shown.length && <Empty title="No stays match">{data.hotels.length ? "Clear a filter to see more." : `The free map we use has no stays for ${place} right now. The booking sites above do.`}</Empty>}
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shown.slice(0, n).map(({ h, score, away, why }) => {
          const on = h.id === chosen, inCompare = compare.includes(h.id), guess = nightlyOf(h), phone = phoneOf(h.phone);
          return (
            <motion.li layout="position" transition={{ duration: 0.3 }} key={h.id} onMouseEnter={() => map && setSel(h.id)} className={clsx("flex flex-col rounded-xl border p-4", on ? "border-ink bg-[#fff8dc] ring-1 ring-ink" : "border-line bg-white")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {h.image && <img src={h.image} alt="" loading="lazy" className="mb-3 h-40 w-full rounded-lg object-cover" />}
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-xl break-words">{h.name}</h3><p className="small mt-1 capitalize">{h.kind.replace("_", " ")}{h.stars && `, ${h.stars} star`}</p></div><p className="num shrink-0 rounded-md bg-coach px-2 py-1 text-center font-bold text-white" title="Match score">{score}<span className="block text-[0.75rem] font-medium">match</span></p></div>
              <p className="mt-2 text-[0.98rem]">{why}</p>
              <p className="small mt-1">{away.toFixed(1)} km from the middle of the sights{nearest(h) && `. Nearest: ${nearest(h).name}`}</p>
              {h.address && <p className="small mt-1">{h.address}</p>}
              <div className="mt-3 flex-1">{h.pricePerNight ? <p className="num text-xl font-bold">{inr(h.pricePerNight)} <span className="text-[0.9rem] font-normal text-soft">a night, {inr(h.pricePerNight * rooms * nights)} total</span><span className="mt-1 block"><Lamp kind={h.priceKind ?? "live"}>{h.priceSource}{h.fetchedAt && `, ${stamp(h.fetchedAt)}`}</Lamp></span></p> : <><Lamp kind="snapshot">Listed, price not verified</Lamp>{guess && <span className="small num block">We&apos;d budget about {inr(guess.rate)} a night, {guess.basis}.</span>}</>}</div>
              <div className="no-print mt-3 flex flex-wrap items-center gap-x-1">
                <a className="btn-text" href={`https://www.google.com/travel/search?q=${encodeURIComponent(`${h.name} ${place}`)}`} target="_blank" rel="noopener noreferrer">Prices<ExternalLink aria-hidden className="size-3.5" /></a>
                {h.id.startsWith("osm") && <a className="btn-text" href={h.url} target="_blank" rel="noopener noreferrer">Listing<ExternalLink aria-hidden className="size-3.5" /></a>}
                {web(h.website) && <a className="btn-text" href={h.website} target="_blank" rel="noopener noreferrer">Website<ExternalLink aria-hidden className="size-3.5" /></a>}
                {phone && <a className="btn-text num" href={phone.href}><Phone aria-hidden className="size-3.5" />{phone.text}</a>}
                <SaveButton place={{ key: h.id, kind: "hotel", name: h.name, destination: place, url: h.url }} />
              </div>
              <div className="no-print mt-2 flex gap-2">
                <button type="button" className="btn btn-line flex-1" aria-pressed={inCompare} disabled={!inCompare && compare.length >= 3} onClick={() => setCompare(inCompare ? compare.filter((x) => x !== h.id) : [...compare, h.id])}>{inCompare ? <><Check aria-hidden className="size-4" />Comparing</> : "Compare"}</button>
                {onChoose && h.priceKind !== "test" && <button type="button" className={clsx("btn flex-1", on ? "bg-ink text-white" : "btn-go")} aria-pressed={on} onClick={() => onChoose(h)}>{on ? "Your base" : "Stay here"}</button>}
              </div>
            </motion.li>
          );
        })}
      </ul>
      {shown.length > n && <button type="button" className="btn btn-line" onClick={() => setN(n + 12)}>Show more stays</button>}
    </div>
  );
}
