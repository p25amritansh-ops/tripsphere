"use client";
import { ArrowDown, ArrowUp, BedDouble, CloudRain, ExternalLink, GripVertical, Landmark, LoaderCircle, LogOut, MapPin, Plus, RefreshCw, Sun, Trash2, UtensilsCrossed } from "lucide-react";
import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { call } from "@/lib/client";
import { clsx } from "@/lib/clsx";
import { clock, day, fromTimeInput, hm, toTimeInput } from "@/lib/format";
import type { LatLon } from "@/lib/geo";
import { retime, sightDraft, type Draft } from "@/lib/planner";
import type { Activity, Place, Plan } from "@/lib/types";
import { thumb } from "@/lib/photo";
import { TripMap, type Pin } from "./map";
import { Notice, Photo } from "./ui";

const ICON = { arrive: BedDouble, sight: Landmark, meal: UtensilsCrossed, depart: LogOut, custom: MapPin };
export const baseOf = (p: Plan): LatLon => { const h = p.hotel ?? p.days.flatMap((d) => d.items).find((i) => i.kind === "arrive"); return h?.lat != null && h.lon != null ? { lat: h.lat, lon: h.lon } : p.destination; };

export function Itinerary({ plan, onChange, places, onRebuild, readOnly }: { plan: Plan; onChange: (p: Plan) => void; places: Place[]; onRebuild: (index: number | null) => Promise<void>; readOnly?: boolean }) {
  const [at, setAt] = useState(0), [selected, setSelected] = useState<string | null>(null), [adding, setAdding] = useState(false), [custom, setCustom] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [line, setLine] = useState<[number, number][] | null>(null);
  const index = Math.min(at, plan.days.length - 1), today = plan.days[index], base = baseOf(plan);
  const setItems = (items: (Activity | Draft)[], start = today.items[0]?.start ?? 480) => onChange({ ...plan, days: plan.days.map((d, i) => (i === index ? { ...d, items: retime(items, d.date, base, start) } : d)) });
  const patch = (id: string, p: Partial<Activity>) => setItems(today.items.map((x) => (x.id === id ? { ...x, ...p } : x)), today.items[0]?.id === id && p.notBefore != null ? p.notBefore : undefined);
  const move = (i: number, by: number) => { const next = [...today.items]; next.splice(i + by, 0, ...next.splice(i, 1)); setItems(next); };

  const located = useMemo(() => today.items.filter((x) => x.lat != null && x.lon != null), [today]);
  const pins: Pin[] = located.map((x, i) => ({ id: x.id, lat: x.lat!, lon: x.lon!, label: x.title, kind: x.kind === "meal" ? "food" : x.kind === "arrive" || x.kind === "depart" ? "stay" : "sight", n: i + 1 }));
  const path = JSON.stringify(located.map((x) => ({ lat: x.lat, lon: x.lon })));
  useEffect(() => {
    const points = JSON.parse(path) as LatLon[];
    if (points.length < 2) return;
    let live = true;
    const t = setTimeout(() => call<{ line: [number, number][] | null }>("/api/route-line", "POST", { points }).then((r) => live && setLine(r.line ?? points.map((p) => [p.lon, p.lat])), () => live && setLine(points.map((p) => [p.lon, p.lat]))), 400);
    return () => { live = false; clearTimeout(t); };
  }, [path]);

  const used = new Set(plan.days.flatMap((d) => d.items.map((x) => x.placeId))), free = places.filter((p) => !used.has(p.id));
  const add = (item: Draft) => { const items: (Activity | Draft)[] = [...today.items], end = items.findIndex((x) => x.kind === "depart"); items.splice(end < 0 ? items.length : end, 0, item); setItems(items); setAdding(false); setCustom(""); };
  const rebuild = async (i: number | null) => { setBusy(true); setError(""); try { await onRebuild(i); } catch (e) { setError((e as Error).message); } setBusy(false); };
  const shots = today.items.flatMap((x) => { const p = places.find((y) => y.id === x.placeId); return p?.image ? [{ x, p }] : []; });
  const w = plan.weather[index], travel = today.items.reduce((a, x) => a + (x.travel?.mins ?? 0), 0);

  return (
    <div className="grid gap-6 print:block lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
      <div className="min-w-0">
        <div role="tablist" aria-label="Days" className="no-print -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {plan.days.map((d, i) => <button key={d.date} role="tab" id={`tab-${i}`} aria-controls="day-panel" aria-selected={i === index} onClick={() => { setAt(i); setSelected(null); setLine(null); }} className={clsx("relative min-h-11 shrink-0 rounded-lg px-4 py-1.5 text-left font-semibold", i === index ? "text-ink" : "bg-mist text-soft hover:text-ink")}>{i === index && <motion.span layoutId="day" className="absolute inset-0 rounded-lg border-2 border-ink bg-board" transition={{ duration: 0.35, ease: [0.22, 0.8, 0.24, 1] }} />}<span className="relative block leading-tight">Day {i + 1}<span className="block text-[0.85rem] font-medium">{day(d.date)}</span></span></button>)}
        </div>
        <div className="no-print mb-3 flex flex-wrap items-center gap-x-5 gap-y-1">
          <h3 className="text-2xl">{day(today.date, { weekday: "long", day: "numeric", month: "long" })}</h3>
          {w && <p className="num flex items-center gap-1.5 text-soft">{w.rain >= 5 ? <CloudRain aria-hidden className="size-4" /> : <Sun aria-hidden className="size-4" />}{w.min}–{w.max}°C{w.rain >= 1 && `, ${w.rain} mm rain`}{w.kind === "estimate" && " (3-year average)"}</p>}
          <p className="num text-soft">{hm(travel)} of travel</p>
        </div>
        {error && <div className="mb-3"><Notice kind="error">{error}</Notice></div>}
        {shots.length > 1 && <ul aria-label="Photos of today's stops" className="no-print -mx-4 mb-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">{shots.map(({ x, p }, i) => (
          <motion.li key={x.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.08 }} className="w-56 shrink-0 snap-start sm:w-64"><button type="button" aria-label={`Show ${x.title}`} aria-pressed={selected === x.id} onClick={() => setSelected(selected === x.id ? null : x.id)} className={clsx("group relative block h-40 w-full overflow-hidden rounded-xl text-left ring-offset-2", selected === x.id && "ring-3 ring-ink")}>
            <Photo image={{ ...p.image!, src: thumb(p.image!.src, 500) }} alt="" credit={false} className="size-full [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-110" /><span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pt-10 pb-2 font-semibold text-white"><span className="num mr-2 inline-grid size-6 place-items-center rounded-full bg-board text-sm font-bold text-ink">{located.indexOf(x) + 1}</span>{x.title}<span className="mt-1 block truncate text-[0.7rem] font-normal text-white/85">{[p.image!.author, p.image!.license].filter(Boolean).join(", ")}</span></span></button></motion.li>))}</ul>}
        <div id="day-panel" role="tabpanel" aria-labelledby={`tab-${index}`} aria-busy={busy} className={clsx("no-print transition-opacity", busy && "opacity-50")}>
          <Reorder.Group axis="y" values={today.items.map((x) => x.id)} onReorder={(ids: string[]) => !readOnly && setItems(ids.map((id) => today.items.find((x) => x.id === id)!))} as="ol" className="relative">
            <AnimatePresence initial={false} mode="popLayout">
              {today.items.map((x, i) => <Stop key={x.id} item={x} first={!i} last={i === today.items.length - 1} number={located.indexOf(x) + 1} selected={selected === x.id} readOnly={readOnly} onSelect={() => setSelected(selected === x.id ? null : x.id)} onUp={i ? () => move(i, -1) : undefined} onDown={i < today.items.length - 1 ? () => move(i, 1) : undefined} onRemove={() => setItems(today.items.filter((y) => y.id !== x.id))} onPatch={(p) => patch(x.id, p)} place={places.find((p) => p.id === x.placeId)} />)}
            </AnimatePresence>
          </Reorder.Group>
        </div>
        {!readOnly && (
          <div className="no-print mt-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-line" aria-expanded={adding} onClick={() => setAdding(!adding)}><Plus aria-hidden className="size-4" />Add a stop</button>
              <button type="button" className="btn btn-line" disabled={busy} onClick={() => rebuild(index)}>{busy ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : <RefreshCw aria-hidden className="size-4" />}New ideas for day {index + 1}</button>
              <button type="button" className="btn btn-line" disabled={busy} onClick={() => { if (confirm("Replace every day? Your changes to the itinerary will be lost.")) rebuild(null); }}>Rebuild all days</button>
            </div>
            {adding && (
              <div className="rounded-xl border border-line p-4">
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) add({ id: `c-${Date.now()}`, kind: "custom", title: custom.trim().slice(0, 160), mins: 60 }); }}><input aria-label="Your own stop" className="field" placeholder="Your own stop, such as “Meet friends”" maxLength={160} value={custom} onChange={(e) => setCustom(e.target.value)} /><button className="btn btn-coach" disabled={!custom.trim()}>Add</button></form>
                {free.length ? <ul className="mt-3 divide-y divide-line">{free.map((p) => <li key={p.id} className="flex items-center gap-3 py-2">{p.image && <Photo image={{ ...p.image, src: thumb(p.image.src, 330) }} alt="" credit={false} className="h-14 w-20 shrink-0 rounded-md" />}<span className="min-w-0 flex-1"><b className="font-semibold">{p.name}</b> <span className="small">{hm(p.mins)}, {p.tags.slice(0, 2).join(" and ")}</span></span><button type="button" className="btn-text" aria-label={`Add ${p.name}`} onClick={() => add(sightDraft(p))}><Plus aria-hidden className="size-4" />Add</button></li>)}</ul> : <p className="small mt-3">Every sight we know here is already in your plan.</p>}
              </div>
            )}
          </div>
        )}
        <div className="hidden print:block">{plan.days.map((d, i) => <div key={d.date} className="day-card mt-4"><h3 className="text-xl">Day {i + 1}, {day(d.date)}</h3><ul>{d.items.map((x) => <li key={x.id} className="flex gap-4 border-b border-line py-1.5"><span className="num w-44 shrink-0 font-semibold">{clock(x.start)} to {clock(x.start + x.mins)}</span><span>{x.title}{x.travel && <span className="small">, {x.travel.km} km, about {hm(x.travel.mins)} from the last stop</span>}{(x.warn || x.note) && <span className="small block">{x.warn || x.note}</span>}</span></li>)}</ul></div>)}</div>
      </div>
      <div className="no-print lg:sticky lg:top-24 lg:self-start"><TripMap className="h-80 lg:h-[calc(100dvh-9rem)]" pins={pins} line={line} selected={selected} onSelect={setSelected} /><p className="small mt-2">Stops are numbered in visiting order. Road line: OSRM and OpenStreetMap.</p></div>
    </div>
  );
}

function Stop({ item: x, first, last, number, selected, readOnly, onSelect, onUp, onDown, onRemove, onPatch, place }: { item: Activity; first: boolean; last: boolean; number: number; selected: boolean; readOnly?: boolean; onSelect: () => void; onUp?: () => void; onDown?: () => void; onRemove: () => void; onPatch: (p: Partial<Activity>) => void; place?: Place }) {
  const drag = useDragControls(), Icon = ICON[x.kind];
  return (
    <Reorder.Item value={x.id} dragListener={false} dragControls={drag} as="li" exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3, ease: [0.22, 0.8, 0.24, 1] }} className="relative bg-white">
      {x.travel && !first && <p className="num small relative ml-[1.1rem] border-l-4 border-dotted border-[#8b95a9] py-2 pl-8">{x.travel.km} km, about {hm(x.travel.mins)}</p>}
      <div className={clsx("relative flex gap-3 rounded-xl p-2 transition-colors", selected && "bg-[#fff8dc]")}>
        {!last && <span aria-hidden className="absolute top-10 bottom-0 left-[1.6rem] w-1 bg-ink" />}
        <span className={clsx("num relative z-10 grid size-9 shrink-0 place-items-center rounded-full border-3 border-ink font-bold", x.kind === "meal" ? "bg-white" : "bg-board")}>{number || <Icon aria-hidden className="size-4" />}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <button type="button" onClick={onSelect} aria-expanded={selected} className="min-w-0 flex-1 text-left"><span className="num block text-[0.95rem] font-semibold text-coach">{clock(x.start)} to {clock(x.start + x.mins)}</span><span className="block text-lg leading-snug font-semibold">{x.title}</span></button>
            {place?.image && !selected && <button type="button" tabIndex={-1} aria-hidden onClick={onSelect} className="group h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-mist sm:h-24 sm:w-40"><motion.img src={thumb(place.image.src, 330)} alt="" loading="lazy" decoding="async" initial={{ opacity: 0, scale: 1.15 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="size-full object-cover transition-transform duration-500 group-hover:scale-110" /></button>}
            {!readOnly && <button type="button" aria-label={`Drag ${x.title}`} onPointerDown={(e) => drag.start(e)} className="no-print grid size-11 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-soft hover:bg-mist active:cursor-grabbing"><GripVertical aria-hidden className="size-5" /></button>}
          </div>
          {x.warn && <p className="mt-0.5 font-medium text-stop">{x.warn}</p>}
          {x.note && <p className="small">{x.note}</p>}
          <AnimatePresence initial={false}>
            {selected && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                {place?.image && <Photo image={{ ...place.image, src: thumb(place.image.src, 500) }} alt={place.name} className="mt-2 h-52 rounded-lg sm:h-64" />}
                {place?.about && <p className="mt-1 text-[0.98rem]">{place.about}</p>}
                {x.kind === "sight" && <p className="small mt-1">{x.hours ? `Hours: ${x.hours} (OpenStreetMap)` : x.usual ? "Opening hours aren't verified. We planned for the usual 9 or 10 am to 5 pm, so check before you go." : "Opening hours aren't verified. Check before you go."}{place?.charge && ` Entry: ${place.charge} (OpenStreetMap).`}</p>}
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  {!readOnly && <><label className="small">Start<input type="time" className="field mt-0.5 block w-32" value={toTimeInput(x.start)} onChange={(e) => e.target.value && onPatch({ notBefore: fromTimeInput(e.target.value) })} /></label><label className="small">Minutes<input type="number" min={5} max={900} step={15} className="field mt-0.5 block w-24" defaultValue={x.mins} onBlur={(e) => { const n = Math.round(+e.target.value); if (n >= 5 && n <= 900) onPatch({ mins: n }); else e.target.value = String(x.mins); }} /></label>
                    <button type="button" className="btn-text min-h-11" disabled={!onUp} onClick={onUp}><ArrowUp aria-hidden className="size-4" />Earlier</button><button type="button" className="btn-text min-h-11" disabled={!onDown} onClick={onDown}><ArrowDown aria-hidden className="size-4" />Later</button><button type="button" className="btn-text min-h-11 text-stop" onClick={onRemove}><Trash2 aria-hidden className="size-4" />Remove</button></>}
                  {x.lat != null && <a className="btn-text min-h-11" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lon}`}>Directions<ExternalLink aria-hidden className="size-3.5" /></a>}
                  {x.url && <a className="btn-text min-h-11" target="_blank" rel="noopener noreferrer" href={x.url}>{x.url.includes("wikipedia") ? "Wikipedia" : "Listing"}<ExternalLink aria-hidden className="size-3.5" /></a>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Reorder.Item>
  );
}
