"use client";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { ApiError, call } from "@/lib/client";
import { addDays, todayIST } from "@/lib/format";
import type { Destination, TransportOption } from "@/lib/types";
import { HotelList, type HotelData } from "./hotel-list";
import { PlaceInput, type PlaceValue } from "./place-input";
import { TransportList } from "./transport-list";
import { Notice, Skeleton } from "./ui";

const Num = ({ name, label, value, min, max }: { name: string; label: string; value: number; min: number; max: number }) => <label className="block"><span className="label">{label}</span><input name={name} type="number" inputMode="numeric" className="field" defaultValue={value} min={min} max={max} required /></label>;
const Go = ({ busy, children }: { busy: boolean; children: string }) => <button className="btn btn-go self-end" disabled={busy}>{busy && <LoaderCircle aria-hidden className="size-4 animate-spin" />}{children}</button>;
const Loading = () => <div role="status" aria-label="Loading" className="grid gap-4 md:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-52" />)}</div>;

export function TravelSearch({ to }: { to: PlaceValue | null }) {
  const [from, setFrom] = useState<PlaceValue | null>(null), [dest, setDest] = useState(to), [busy, setBusy] = useState(false), [error, setError] = useState(""), [tried, setTried] = useState(false), [people, setPeople] = useState(2);
  const [res, setRes] = useState<{ options: TransportOption[]; notes: string[]; from: string; destination: Pick<Destination, "name" | "stationNote" | "airportNote"> } | null>(null);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setTried(true); if (!from || !dest) return;
    const d = new FormData(e.currentTarget), adults = +d.get("adults")!; setBusy(true); setError("");
    try { const r = await call<Omit<NonNullable<typeof res>, "from">>("/api/transport", "POST", { origin: { name: from.name, lat: from.lat, lon: from.lon, iata: from.iata, station: from.station }, destination: dest.slug ?? dest.name, date: d.get("date"), adults, children: 0 }); setRes({ ...r, from: from.name }); setPeople(adults); } catch (x) { setError((x as ApiError).message); }
    setBusy(false);
  };
  return <><form noValidate onSubmit={submit} className="grid gap-4 rounded-xl bg-mist p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_11rem_7rem_auto]"><PlaceInput label="From" placeholder="Nagpur" value={from} onPick={setFrom} invalid={tried && !from ? "Pick a city from the list" : undefined} /><PlaceInput label="To" placeholder="Delhi" value={dest} onPick={setDest} invalid={tried && !dest ? "Pick a city from the list" : undefined} /><label className="block"><span className="label">Date</span><input name="date" type="date" className="field" min={todayIST()} defaultValue={addDays(todayIST(), 21)} required /></label><Num name="adults" label="People" value={2} min={1} max={12} /><Go busy={busy}>Compare</Go></form>
    <div className="mt-8" aria-live="polite">{error ? <Notice kind="error">{error}</Notice> : busy ? <Loading /> : res && <><h2 className="mb-4 text-3xl">{res.from} to {res.destination.name}</h2>{[...res.notes, res.destination.stationNote, res.destination.airportNote].filter(Boolean).map((n) => <div key={n} className="mb-3"><Notice kind="wait">{n}</Notice></div>)}<TransportList options={res.options} people={people} /></>}</div></>;
}
export function HotelSearch({ to }: { to: PlaceValue | null }) {
  const [dest, setDest] = useState(to), [busy, setBusy] = useState(false), [error, setError] = useState(""), [tried, setTried] = useState(false), [res, setRes] = useState<{ data: HotelData; start: string; nights: number; adults: number; rooms: number } | null>(null);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setTried(true); if (!dest) return;
    const d = new FormData(e.currentTarget), start = String(d.get("in")), nights = Math.round((+new Date(String(d.get("out"))) - +new Date(start)) / 864e5);
    if (!(nights >= 1 && nights <= 30)) return setError("Choose a checkout date 1 to 30 nights after check-in.");
    const q = { start, nights, adults: +d.get("adults")!, rooms: +d.get("rooms")! }; setBusy(true); setError("");
    try { setRes({ ...q, data: await call<HotelData>(`/api/hotels?${new URLSearchParams({ destination: dest.slug ?? dest.name, start, nights: String(nights), adults: String(q.adults), children: String(d.get("children")), rooms: String(q.rooms) })}`) }); } catch (x) { setError((x as ApiError).message); }
    setBusy(false);
  };
  return <><form noValidate onSubmit={submit} className="grid grid-cols-2 gap-4 rounded-xl bg-mist p-5 lg:grid-cols-[1fr_10rem_10rem_5rem_5.5rem_5rem_auto]"><div className="col-span-2 lg:col-span-1"><PlaceInput label="Destination" placeholder="Jaipur" value={dest} onPick={setDest} invalid={tried && !dest ? "Pick a city from the list" : undefined} /></div><label className="block"><span className="label">Check-in</span><input name="in" type="date" className="field" min={todayIST()} defaultValue={addDays(todayIST(), 21)} required /></label><label className="block"><span className="label">Checkout</span><input name="out" type="date" className="field" min={todayIST()} defaultValue={addDays(todayIST(), 23)} required /></label><Num name="adults" label="Adults" value={2} min={1} max={12} /><Num name="children" label="Children" value={0} min={0} max={8} /><Num name="rooms" label="Rooms" value={1} min={1} max={8} /><Go busy={busy}>Search</Go></form>
    <div className="mt-8" aria-live="polite">{error ? <Notice kind="error">{error}</Notice> : busy ? <Loading /> : res && <><h2 className="mb-4 text-3xl">Stays in {res.data.destination.name}</h2><HotelList key={res.data.destination.slug} {...res} style="balanced" /></>}</div></>;
}
