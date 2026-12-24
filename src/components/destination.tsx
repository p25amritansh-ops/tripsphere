"use client";
import { CloudRain, ExternalLink, Sun, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { recent, useApi } from "@/lib/client";
import { clsx } from "@/lib/clsx";
import { day, hm, stamp } from "@/lib/format";
import { km } from "@/lib/geo";
import type { Destination, Tag, WeatherDay } from "@/lib/types";
import { TripMap, type Pin } from "./map";
import { SaveButton } from "./save-button";
import { Empty, Lamp, Notice, Photo, Skeleton } from "./ui";

export function Remember({ slug, name }: { slug: string; name: string }) { useEffect(() => { recent.set([{ slug, name }, ...(recent.read() ?? []).filter((d) => d.slug !== slug)].slice(0, 5)); }, [slug, name]); return null; }
interface News { title: string; url: string; source: string; date: string }
export function LivePanel({ slug, name }: { slug: string; name: string }) {
  const { data, error, loading, reload } = useApi<{ weather: { days: WeatherDay[]; fetchedAt: string } | null; alerts: News[] | null }>(`/api/live/${slug}`), press = useApi<{ news: News[] | null }>(`/api/live/${slug}?part=news`), news = press.data?.news;
  if (error) return <Notice kind="error">{error.message} <button className="underline" onClick={reload}>Try again</button></Notice>;
  if (loading || !data) return <div className="space-y-4" role="status" aria-label="Loading weather and alerts"><Skeleton className="h-44" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div>;
  const wet = data.weather?.days.filter((d) => d.rain >= 50) ?? [], hot = data.weather?.days.filter((d) => d.max >= 42) ?? [];
  const list = (items: News[]) => <ul className="mt-2 space-y-3">{items.map((n) => <li key={n.url}><a href={n.url} target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-4 hover:underline">{n.title}</a><p className="small">{n.source}, {stamp(n.date)}</p></li>)}</ul>;
  return (
    <aside className="space-y-8">
      <section><div className="flex items-center justify-between"><h2 className="text-2xl">Next 7 days</h2>{data.weather && <Lamp kind="live" />}</div>{data.weather ? <><ol className="mt-3 space-y-1.5">{data.weather.days.map((d, i) => <li key={d.date} className="num grid grid-cols-[4.5rem_1.5rem_1fr_auto] items-center gap-2"><span className="font-medium">{i ? day(d.date, { weekday: "short", day: "numeric" }) : "Today"}</span>{d.rain >= 2 ? <CloudRain aria-label="Rain" className="size-5 text-coach" /> : <Sun aria-label="Mostly dry" className="size-5 text-wait" />}<span aria-hidden className="relative h-2 rounded-full bg-mist"><motion.span className="absolute h-full rounded-full bg-board" style={{ left: `${Math.max(0, ((d.min + 10) / 58) * 100)}%` }} initial={{ width: 0 }} animate={{ width: `${((d.max - d.min) / 58) * 100}%` }} transition={{ duration: 0.6, delay: i * 0.06 }} /></span><span>{d.min}–{d.max}°C{d.rain >= 1 && `, ${d.rain} mm`}</span></li>)}</ol><p className="small mt-2">Open-Meteo, {stamp(data.weather.fetchedAt)}</p>{(!!wet.length || !!hot.length) && <div className="mt-3"><Notice kind="wait">{wet.length ? `Heavy rain is forecast on ${wet.map((d) => day(d.date)).join(", ")}.` : `Extreme heat is forecast on ${hot.map((d) => day(d.date)).join(", ")}.`} This comes from the forecast and isn&apos;t an official warning.</Notice></div>}</> : <p className="mt-2 text-soft">The forecast isn&apos;t loading right now. <button className="text-coach underline" onClick={reload}>Try again</button></p>}</section>
      <section><h2 className="flex items-center gap-2 text-2xl"><TriangleAlert aria-hidden className="size-5 text-stop" />Official alerts</h2>{data.alerts ? (data.alerts.length ? list(data.alerts) : <p className="mt-2 text-soft">No current alert from the National Disaster Management Authority mentions {name}.</p>) : <p className="mt-2 text-soft">The alert feed isn&apos;t loading. Check <a className="text-coach underline" href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">NDMA Sachet</a> directly.</p>}</section>
      <section><h2 className="text-2xl">In the news</h2>{press.loading ? <Skeleton className="mt-3 h-24" /> : news ? (news.length ? <>{list(news)}<p className="small mt-2">Press reports found through GDELT, not official advice.</p></> : <p className="mt-2 text-soft">No recent travel news found for {name}.</p>) : <p className="mt-2 text-soft">News isn&apos;t loading right now. <button className="text-coach underline" onClick={press.reload}>Try again</button> or <a className="text-coach underline" target="_blank" rel="noopener noreferrer" href={`https://news.google.com/search?q=${encodeURIComponent(`${name} travel`)}&hl=en-IN&gl=IN&ceid=IN:en`}>search Google News</a>.</p>}</section>
    </aside>
  );
}

type Filter = Tag | "all" | "free";
export function DestinationSections({ d }: { d: Destination }) {
  const [filter, setFilter] = useState<Filter>("all"), [q, setQ] = useState(""), [sel, setSel] = useState<string | null>(null), [layers, setLayers] = useState({ sight: true, food: false, stay: false }), [food, setFood] = useState("all"), [n, setN] = useState(12);
  const tags = [...new Set(d.attractions.flatMap((a) => a.tags))], free = d.attractions.some((a) => a.fee === "no");
  const sights = d.attractions.filter((a) => (filter === "all" || (filter === "free" ? a.fee === "no" : a.tags.includes(filter))) && a.name.toLowerCase().includes(q.toLowerCase()));
  const isVeg = (v?: string, c?: string) => v === "yes" || v === "only" || /vegetarian|south indian/i.test(c ?? "");
  const eats = d.restaurants.filter((r) => food === "all" || (food === "cafe" ? r.kind === "cafe" : food === "veg" ? isVeg(r.veg, r.cuisine) : /seafood|chicken|kebab|barbecue|steak|biryani|mughlai/i.test(r.cuisine ?? "")));
  const pins: Pin[] = [...(layers.sight ? sights.map((a) => ({ id: a.id, lat: a.lat, lon: a.lon, label: a.name, kind: "sight" as const })) : []), ...(layers.food ? eats.slice(0, 40).map((r) => ({ id: r.id, lat: r.lat, lon: r.lon, label: r.name, kind: "food" as const })) : []), ...(layers.stay ? d.hotels.slice(0, 40).map((h) => ({ id: h.id, lat: h.lat, lon: h.lon, label: h.name, kind: "stay" as const })) : [])];
  return (
    <>
      <section className="wrap" aria-labelledby="see"><h2 id="see" className="text-4xl">Things to see and do</h2>
        {!d.attractions.length ? <div className="mt-5"><Empty title="Nothing found yet">Wikipedia has no sights with a location close to {d.name}. Try a larger city nearby.</Empty></div> : <>
          <div className="mt-4 flex flex-wrap items-center gap-2"><input type="search" aria-label="Search sights" placeholder="Search sights" className="field w-48" value={q} onChange={(e) => setQ(e.target.value)} /><button type="button" className="chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Popular</button>{free && <button type="button" className="chip" aria-pressed={filter === "free"} onClick={() => setFilter("free")}>Free</button>}{tags.map((t) => <button key={t} type="button" className="chip capitalize" aria-pressed={filter === t} onClick={() => setFilter(t)}>{t}</button>)}</div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <ul className="grid content-start gap-5 sm:grid-cols-2"><AnimatePresence mode="popLayout" initial={false}>{sights.map((a) => (
              <motion.li layout key={a.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} onMouseEnter={() => setSel(a.id)} className={clsx("overflow-hidden rounded-xl border bg-white", sel === a.id ? "border-ink" : "border-line")}>
                <Photo image={a.image} alt={a.name} className="h-40" /><div className="p-4"><h3 className="text-xl">{a.name}</h3>{a.about && <p className="mt-1 line-clamp-4 text-[0.98rem]">{a.about}</p>}
                  <dl className="small mt-2 space-y-0.5"><div><dt className="inline font-medium">Allow </dt><dd className="inline">{hm(a.mins)}, best in the {a.slot === "sunrise" ? "early morning" : a.slot}</dd></div><div><dt className="inline font-medium">Hours: </dt><dd className="inline">{a.hours ?? "not verified"}</dd></div>{(a.charge || a.fee) && <div><dt className="inline font-medium">Entry: </dt><dd className="inline">{a.charge ?? (a.fee === "no" ? "free" : "ticketed")}</dd></div>}<div><dt className="inline font-medium">From centre: </dt><dd className="inline">{Math.max(1, Math.round(km(d, a) * (a.detour ?? 1.35)))} km by road, approx.</dd></div>{a.wheelchair && <div><dt className="inline font-medium">Wheelchair access: </dt><dd className="inline">{a.wheelchair}</dd></div>}</dl>
                  <div className="mt-2 -ml-2 flex flex-wrap"><a className="btn-text" href={a.url} target="_blank" rel="noopener noreferrer">{a.url.includes("wikipedia") ? "Wikipedia" : "OpenStreetMap"}<ExternalLink aria-hidden className="size-3.5" /></a>{a.website?.startsWith("http") && <a className="btn-text" href={a.website} target="_blank" rel="noopener noreferrer">Official site<ExternalLink aria-hidden className="size-3.5" /></a>}<SaveButton place={{ key: a.id, kind: "attraction", name: a.name, destination: d.name, url: a.url }} /></div></div>
              </motion.li>))}</AnimatePresence>{!sights.length && <li className="text-soft sm:col-span-2">No sights match. Clear the search or pick another filter.</li>}</ul>
            <div className="lg:sticky lg:top-24 lg:self-start"><div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Show on map">{([["sight", "Sights", "bg-board"], ["food", "Food", "bg-stop"], ["stay", "Stays", "bg-coach"]] as const).map(([k, l, c]) => <button key={k} type="button" className="chip" aria-pressed={layers[k]} onClick={() => setLayers({ ...layers, [k]: !layers[k] })}><span aria-hidden className={clsx("size-3 rounded-full ring-1 ring-ink", c)} />{l}</button>)}</div><TripMap className="h-[28rem] lg:h-[calc(100dvh-12rem)]" pins={pins} selected={sel} onSelect={setSel} /></div>
          </div></>}
      </section>
      <section className="wrap mt-16" aria-labelledby="eat"><h2 id="eat" className="text-4xl">What to eat</h2>
        {!d.curated && !!d.dishes.length && <p className="mt-2 text-lg text-soft">Dishes from across {d.state}.</p>}{!!d.dishes.length && <ul className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">{d.dishes.map((x) => <li key={x.name} className="border-t-3 border-ink pt-3"><h3 className="flex items-center gap-2 text-xl"><span role="img" aria-label={x.veg ? "Vegetarian" : "Non-vegetarian"} className={clsx("grid size-4 place-items-center border-2", x.veg ? "border-go" : "border-stop")}><span className={clsx("size-2 rounded-full", x.veg ? "bg-go" : "bg-stop")} /></span>{x.name}</h3><p className="text-soft">{x.note}</p></li>)}</ul>}
        <div className="mt-8 flex flex-wrap items-center gap-2"><h3 className="mr-3 text-2xl">Places to eat</h3>{[["all", "All"], ["veg", "Vegetarian"], ["nonveg", "Meat and seafood"], ["cafe", "Cafes"]].map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={food === k} onClick={() => { setFood(k); setN(12); }}>{l}</button>)}</div>
        <p className="small mt-3">From OpenStreetMap, which doesn&apos;t hold ratings or prices. Vegetarian shows places tagged that way, so it will miss some.</p>
        {eats.length ? <ul className="mt-4 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">{eats.slice(0, n).map((r) => <li key={r.id} className="border-t border-line py-3"><h4 className="text-lg font-semibold">{r.name}</h4><p className="small first-letter:uppercase">{[r.cuisine, r.address].filter(Boolean).join(". ") || r.kind}</p><p className="small">Hours: {r.hours ?? "not listed"}</p><div className="-ml-2 flex flex-wrap"><a className="btn-text" href={`https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lon}`} target="_blank" rel="noopener noreferrer">Directions</a><a className="btn-text" href={r.url} target="_blank" rel="noopener noreferrer">Listing</a><SaveButton place={{ key: r.id, kind: "restaurant", name: r.name, destination: d.name, url: r.url }} /></div></li>)}</ul> : <p className="mt-4 text-soft">Nothing listed for this filter.</p>}
        {eats.length > n && <button type="button" className="btn btn-line mt-4" onClick={() => setN(n + 12)}>Show more places</button>}
      </section>
    </>
  );
}
