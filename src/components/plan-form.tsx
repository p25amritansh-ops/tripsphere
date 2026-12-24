"use client";
import { ArrowRight, ChevronDown, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, call, draft } from "@/lib/client";
import { addDays, fromTimeInput, todayIST, toTimeInput } from "@/lib/format";
import { STYLES, TAGS, type Inputs, type Plan, type Tag } from "@/lib/types";
import { Notice } from "./ui";
import { PlaceInput, type PlaceValue } from "./place-input";

export type FormDefaults = Partial<Omit<Inputs, "destination">> & { destination?: PlaceValue | null };
const STYLE_LABEL = { budget: "Budget-friendly", balanced: "Balanced", premium: "Premium" };

/** compact shows the essentials and folds everything else away. With `edit`, it changes that plan instead of starting a new one. */
export function PlanForm({ defaults = {}, compact, edit }: { defaults?: FormDefaults; compact?: boolean; edit?: { plan: Plan; onDone: (p: Plan) => void } }) {
  const router = useRouter();
  const [origin, setOrigin] = useState<PlaceValue | null>(defaults.origin ?? null), [dest, setDest] = useState<PlaceValue | null>(defaults.destination ?? null);
  const [f, setF] = useState({ start: defaults.start ?? "", days: String(defaults.days ?? 3), adults: String(defaults.adults ?? 2), children: String(defaults.children ?? 0), rooms: String(defaults.rooms ?? 1), budget: defaults.budget ? String(defaults.budget) : "", style: defaults.style ?? "balanced", pace: defaults.pace ?? "balanced", food: defaults.food ?? "any", arriveAt: toTimeInput(defaults.arriveAt ?? 720), leaveAt: toTimeInput(defaults.leaveAt ?? 1020) });
  const [interests, setInterests] = useState<Tag[]>(defaults.interests ?? []), [errors, setErrors] = useState<Record<string, string>>({}), [failure, setFailure] = useState(""), [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setF({ ...f, [k]: e.target.value }); clear(k); };
  // A corrected field drops its error straight away instead of at the next submit.
  const clear = (k: string) => setErrors(({ [k]: _, ...rest }) => rest); // eslint-disable-line @typescript-eslint/no-unused-vars
  const [slow, setSlow] = useState(false);
  useEffect(() => { if (!busy) return; const t = setTimeout(() => setSlow(true), 8000); return () => { clearTimeout(t); setSlow(false); }; }, [busy]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, bad: Record<string, string> = {}, int = (s: string) => (/^\d+$/.test(s) ? +s : NaN), within = (s: string, a: number, b: number) => int(s) >= a && int(s) <= b;
    if (!origin) bad.origin = "Pick your starting city from the list";
    if (!dest) bad.destination = "Pick a destination from the list";
    if (!f.start) bad.start = "Choose a start date"; else if (f.start < todayIST()) bad.start = "Choose today or later";
    if (!within(f.days, 1, 14)) bad.days = "Between 1 and 14 days";
    if (!within(f.adults, 1, 12)) bad.adults = "Between 1 and 12";
    if (!within(f.children, 0, 8)) bad.children = "Between 0 and 8";
    if (!within(f.rooms, 1, 8)) bad.rooms = "Between 1 and 8"; else if (+f.rooms > +f.adults) bad.rooms = "One adult per room at least";
    if (f.budget && !within(f.budget, 500, 1_000_000)) bad.budget = "At least ₹500";
    setErrors(bad); setFailure("");
    if (Object.keys(bad).length) { requestAnimationFrame(() => { const el = form.querySelector<HTMLElement>("[aria-invalid=true]"); const fold = el?.closest("details"); if (fold) fold.open = true; el?.focus(); }); return; }
    setBusy(true);
    try {
      const inputs = {
        origin: { name: origin!.name, lat: origin!.lat, lon: origin!.lon, iata: origin!.iata, station: origin!.station }, destination: dest!.slug ?? dest!.name, start: f.start, days: +f.days, adults: +f.adults, children: +f.children, rooms: +f.rooms,
        budget: f.budget ? +f.budget : undefined, style: f.style, interests, pace: f.pace, food: f.food, arriveAt: fromTimeInput(f.arriveAt || "12:00"), leaveAt: fromTimeInput(f.leaveAt || "17:00"),
      };
      if (edit) return edit.onDone(await call<Plan>("/api/plan/edit", "POST", { plan: edit.plan, inputs }));
      draft.set(await call<Plan>("/api/plan", "POST", inputs)); router.push("/itinerary");
    } catch (x) { setFailure((x as ApiError).message); setBusy(false); }
  }

  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div><label className="label" htmlFor={`f-${k}`}>{label}</label><input id={`f-${k}`} className={errors[k] ? "field border-stop!" : "field"} value={f[k]} onChange={set(k)} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `e-${k}` : undefined} {...props} />{errors[k] && <p id={`e-${k}`} className="mt-1 text-[0.9rem] font-medium text-stop">{errors[k]}</p>}</div>
  );
  const number = { type: "number", inputMode: "numeric" as const };
  const more = (
    <div className="grid gap-4 sm:grid-cols-2">
      {field("children", "Children", { ...number, min: 0, max: 8 })}
      {field("rooms", "Rooms", { ...number, min: 1, max: 8 })}
      {field("arriveAt", "Arriving on day one at", { type: "time" })}
      {field("leaveAt", "Leaving on the last day at", { type: "time" })}
      <div><label className="label" htmlFor="f-pace">Pace</label><select id="f-pace" className="field" value={f.pace} onChange={set("pace")}><option value="relaxed">Relaxed, up to 3 sights a day</option><option value="balanced">Balanced, up to 4</option><option value="packed">Packed, up to 6</option></select></div>
      <div><label className="label" htmlFor="f-food">Food</label><select id="f-food" className="field" value={f.food} onChange={set("food")}><option value="any">Anything</option><option value="veg">Vegetarian</option></select></div>
      <fieldset className="sm:col-span-2"><legend className="label">What do you enjoy?</legend><div className="flex flex-wrap gap-2">{TAGS.map((t) => <label key={t} className="chip capitalize"><input type="checkbox" className="sr-only" checked={interests.includes(t)} onChange={() => setInterests(interests.includes(t) ? interests.filter((x) => x !== t) : [...interests, t])} />{t}</label>)}</div></fieldset>
    </div>
  );
  return (
    <form onSubmit={submit} noValidate className="space-y-4" aria-busy={busy}>
      <div className="grid gap-4 sm:grid-cols-2">
        <PlaceInput label="Starting from" placeholder="Nagpur" value={origin} onPick={(p) => { setOrigin(p); if (p) clear("origin"); }} invalid={errors.origin} />
        <PlaceInput label="Going to" placeholder="Visakhapatnam" value={dest} onPick={(p) => { setDest(p); if (p) clear("destination"); }} invalid={errors.destination} />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1.5fr_0.8fr_0.8fr_1.1fr]">
        <div className="col-span-2 sm:col-span-1">{field("start", "Start date", { type: "date", min: todayIST(), max: addDays(todayIST(), 540) })}</div>
        {field("days", "Days", { ...number, min: 1, max: 14 })}
        {field("adults", "Adults", { ...number, min: 1, max: 12 })}
        <div className="col-span-2 sm:col-span-1">{field("budget", "Budget each, ₹", { ...number, min: 500, step: 500, placeholder: "Optional" })}</div>
      </div>
      <fieldset><legend className="label">Travel style</legend><div className="flex flex-wrap gap-2">{STYLES.map((s) => <label key={s} className="chip"><input type="radio" name="style" className="sr-only" value={s} checked={f.style === s} onChange={set("style")} />{STYLE_LABEL[s]}</label>)}</div></fieldset>
      {compact ? <details className="group" open={!!edit}><summary className="btn-text -ml-2 list-none [&::-webkit-details-marker]:hidden">More options <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" /></summary><div className="pt-3">{more}</div></details> : more}
      {failure && <Notice kind="error">{failure}</Notice>}
      {slow && <Notice kind="wait">This is taking longer than usual. We&apos;re still trying, and we&apos;ll retry once by ourselves if it doesn&apos;t answer.</Notice>}
      <button className="btn btn-go w-full text-lg" disabled={busy}>{busy ? <><LoaderCircle aria-hidden className="size-5 animate-spin" /> Checking routes, weather and stays</> : <>{edit ? "Update my trip" : "Plan my trip"} <ArrowRight aria-hidden className="size-5" /></>}</button>
    </form>
  );
}
