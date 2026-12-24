"use client";
import { ArrowRight, CalendarCog, Printer } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { budget, SPEND } from "@/lib/budget";
import { call, openPlan, useApi } from "@/lib/client";
import { clsx } from "@/lib/clsx";
import { addDays, clock, day, inr } from "@/lib/format";
import { sameTown } from "@/lib/geo";
import { retime } from "@/lib/planner";
import { nightlyOf } from "@/lib/hotels";
import { recommend } from "@/lib/transport";
import type { Hotel, Place, Plan, Style } from "@/lib/types";
import { BudgetTable, STYLE_NAME } from "./budget-table";
import { EditTrip } from "./edit-trip";
import { HotelList, type HotelData } from "./hotel-list";
import { Itinerary } from "./itinerary";
import { TransportList } from "./transport-list";
import { Board, Notice, Photo, Skeleton } from "./ui";

const TABS = [["itinerary", "Itinerary"], ["travel", "Getting there"], ["stay", "Stay"], ["budget", "Budget"]] as const;
type Tab = (typeof TABS)[number][0] | "bookings";

export function Workspace({ plan, onChange, readOnly, actions, bookings, title }: { plan: Plan; onChange: (p: Plan) => void; readOnly?: boolean; actions?: React.ReactNode; bookings?: React.ReactNode; title?: string }) {
  const [tab, setTab] = useState<Tab>("itinerary"), i = plan.inputs, people = i.adults + i.children, nights = i.days - 1, b = budget(plan), chosen = plan.transport.find((o) => o.id === plan.transportId);
  const { data: info } = useApi<{ attractions: Place[] }>(`/api/destination/${encodeURIComponent(plan.destination.slug)}`);
  const stay = useApi<HotelData>(tab === "stay" ? `/api/hotels?${new URLSearchParams({ destination: plan.destination.slug, start: i.start, nights: String(Math.max(1, nights)), adults: String(i.adults), children: String(i.children), rooms: String(i.rooms) })}` : null);
  const [editing, setEditing] = useState(false), [edited, setEdited] = useState<{ before: Plan; after: string } | null>(null), undo = edited && JSON.stringify(plan) === edited.after ? edited.before : null; // later changes would be lost, so undo ends with the first one
  const latest = useRef({ plan, onChange });
  useEffect(() => { latest.current = { plan, onChange }; if (!readOnly) openPlan.set({ plan, change: onChange }); return () => openPlan.set(null); }, [plan, onChange, readOnly]);

  const rebuild = useCallback(async (index: number | null) => {
    const { days } = await call<{ days: Plan["days"] }>("/api/plan/day", "POST", { plan: latest.current.plan, index, seed: 1 + Math.floor(Math.random() * 999) });
    latest.current.onChange({ ...latest.current.plan, days });
  }, []);
  const setStyle = (style: Style) => { const inputs = { ...i, style }; onChange({ ...plan, inputs, overrides: {}, transportId: recommend(plan.transport.filter((o) => o.kind !== "test"), inputs)?.id ?? plan.transportId }); };
  const setHotel = (hotel: Hotel) => {
    const at = { lat: hotel.lat, lon: hotel.lon };
    const overrides = { ...plan.overrides }; delete overrides.stay; // an amount typed for the old stay doesn't belong to the new one
    onChange({ ...plan, hotel, overrides, days: plan.days.map((d) => ({ ...d, items: retime(d.items.map((x) => (x.kind === "arrive" || x.kind === "depart" ? { ...x, ...at } : x)), d.date, at, d.items[0]?.start ?? 480) })) });
  };
  const setRate = (rate: number | null) => {
    if (!plan.hotel) return;
    const overrides = { ...plan.overrides }; delete overrides.stay;
    onChange({ ...plan, overrides, hotel: { ...plan.hotel, pricePerNight: rate ?? undefined, priceSource: rate ? "the rate you entered" : undefined, priceKind: undefined, fetchedAt: undefined } });
  };
  const leave = chosen ? Math.floor((i.arriveAt - chosen.mins) / 15) * 15 : null, leaveBy = leave == null ? "" : `Leave ${i.origin.name} by about ${clock(leave)}, ${day(addDays(i.start, Math.floor(leave / 1440)))}`;
  const tabs = bookings ? [...TABS, ["bookings", "Bookings"] as const] : TABS;
  return (
    <>
      <section className="on-dark relative isolate overflow-hidden bg-night text-white">
        <Photo image={plan.destination.image} alt="" eager className="absolute! inset-0 -z-10 size-full opacity-45" />
        <div className="wrap flex flex-wrap items-end justify-between gap-6 pt-14 pb-7">
          <div><Board name={plan.destination.name} as="h1" size="md" /><p className="mt-4 text-xl font-semibold [text-shadow:0_1px_6px_#000]">{title && title !== plan.destination.name ? `${title}. ` : ""}{day(i.start)} to {day(addDays(i.start, i.days - 1), { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</p><p className="[text-shadow:0_1px_6px_#000]">{i.adults} adult{i.adults > 1 && "s"}{i.children > 0 && `, ${i.children} child${i.children > 1 ? "ren" : ""}`} from {i.origin.name}</p></div>
          <div className="no-print flex flex-wrap gap-2">{!readOnly && <button type="button" className="btn bg-white text-ink hover:bg-mist" onClick={() => setEditing(true)}><CalendarCog aria-hidden className="size-4" />Edit trip</button>}{actions}<button type="button" className="btn border border-white/60 bg-black/30 text-white hover:bg-black/50" onClick={() => print()}><Printer aria-hidden className="size-4" />Print or save PDF</button></div>
        </div>
      </section>
      {editing && <EditTrip plan={plan} hasBookings={!!bookings} onClose={() => setEditing(false)} onDone={(p) => { setEditing(false); setEdited({ before: plan, after: JSON.stringify(p) }); onChange(p); scrollTo({ top: 0 }); }} />}
      {undo && <div className="wrap no-print pt-4"><Notice>{sameTown(undo.destination, plan.destination) ? "Trip updated. Your stay and the stops that still fit are kept." : `This is a new itinerary for ${plan.destination.name}.`} <button type="button" className="btn-text" onClick={() => { setEdited(null); onChange(undo); }}>Undo</button></Notice></div>}
      <dl className="wrap grid grid-cols-2 gap-x-6 gap-y-4 border-b border-line py-5 md:grid-cols-4">
        {[["Estimated cost", `${inr(b.perPerson)} each`], ["Getting there", chosen?.title ?? "Local travel", leaveBy], ["Base", plan.hotel?.name ?? (nights ? "Not chosen" : "Day trip")], ["Style", STYLE_NAME[i.style]]].map(([k, v, more]) => <div key={k} className="min-w-0"><dt className="small">{k}</dt><dd className="num truncate text-lg font-semibold" title={v}>{v}</dd>{more && <dd className="small num">{more}</dd>}</div>)}
      </dl>
      <div className="wrap py-6">
        {!!plan.notes.length && <details className="mb-5 rounded-lg bg-[#fff4d6] px-4 py-3" open={!readOnly}><summary className="font-semibold">Things to know about this plan</summary><ul className="mt-2 list-disc space-y-1 pl-5">{plan.notes.map((n) => <li key={n}>{n}</li>)}</ul></details>}
        <div role="tablist" aria-label="Trip sections" className="no-print sticky top-16 z-20 -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-line bg-white px-4 sm:mx-0 sm:px-0">
          {tabs.map(([k, label]) => <button key={k} role="tab" id={`t-${k}`} aria-selected={tab === k} aria-controls="trip-panel" onClick={() => setTab(k)} className={clsx("min-h-12 shrink-0 border-b-4 px-4 text-lg font-semibold transition-colors", tab === k ? "border-board text-ink" : "border-transparent text-soft hover:text-ink")}>{label}</button>)}
        </div>
        <div role="tabpanel" id="trip-panel" aria-labelledby={`t-${tab}`}>
          {tab === "itinerary" && <Itinerary plan={plan} onChange={onChange} places={info?.attractions ?? []} onRebuild={rebuild} readOnly={readOnly} />}
          {tab === "travel" && <TransportList options={plan.transport} people={people} chosen={plan.transportId} onChoose={readOnly ? undefined : (transportId) => onChange({ ...plan, transportId })} />}
          {tab === "stay" && (!nights ? <Notice>This is a one-day trip, so you don&apos;t need a hotel.</Notice> : stay.error ? <Notice kind="error">{stay.error.message} <button className="underline" onClick={stay.reload}>Try again</button></Notice> : stay.data ? <>{plan.hotel && <BaseRate key={`${plan.hotel.id}${plan.hotel.pricePerNight}`} plan={plan} onRate={readOnly ? undefined : setRate} />}<HotelList data={stay.data} start={i.start} nights={nights} adults={i.adults} rooms={i.rooms} style={i.style} chosen={plan.hotel?.id} onChoose={readOnly ? undefined : setHotel} /></> : <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((x) => <Skeleton key={x} className="h-56" />)}</div>)}
          {tab === "budget" && <BudgetTable plan={plan} onChange={onChange} onStyle={setStyle} readOnly={readOnly} />}
          {tab === "bookings" && bookings}
        </div>
        {tab !== "budget" && tab !== "bookings" && <button type="button" className="btn-text no-print mt-8" onClick={() => { setTab(tabs[tabs.findIndex(([k]) => k === tab) + 1][0]); scrollTo({ top: 0 }); }}>Next: {tabs[tabs.findIndex(([k]) => k === tab) + 1][1]}<ArrowRight aria-hidden className="size-4" /></button>}
      </div>
    </>
  );
}

/** The chosen stay, what the budget assumes it costs, and a place to type the real rate. */
function BaseRate({ plan, onRate }: { plan: Plan; onRate?: (rate: number | null) => void }) {
  const h = plan.hotel!, i = plan.inputs, room = nightlyOf(h), b = budget(plan), over = i.budget ? b.perPerson - i.budget : 0, own = h.priceSource === "the rate you entered";
  return (
    <section aria-label="Your base" className="mb-6 rounded-xl border-2 border-ink bg-[#fff8dc] p-4 sm:flex sm:items-end sm:justify-between sm:gap-6">
      <div className="min-w-0"><p className="small">Your base</p><h3 className="text-xl break-words">{h.name}</h3>
        <p className="mt-1">Your budget uses <b className="num">{inr(room?.rate ?? SPEND[i.style].room)}</b> a room a night, {room?.basis ?? "our guess, because we don't know this stay's class"}.</p>
        {over > 0 && <p role="status" className="mt-1 font-medium text-stop">The trip is now {inr(over)} per person over your {inr(i.budget!)} limit.</p>}</div>
      {onRate && <form className="mt-3 flex shrink-0 items-end gap-2 sm:mt-0" onSubmit={(e) => { e.preventDefault(); const n = Math.round(+new FormData(e.currentTarget).get("rate")!); if (n >= 100 && n <= 200_000) onRate(n); }}>
        <label><span className="label">Real rate a night, ₹</span><input name="rate" type="number" inputMode="numeric" min={100} max={200000} required className="field w-36" placeholder="From a booking site" defaultValue={own ? h.pricePerNight : ""} /></label><button className="btn btn-coach">Use</button>{own && <button type="button" className="btn-text min-h-11" onClick={() => onRate(null)}>Clear</button>}
      </form>}
    </section>
  );
}
