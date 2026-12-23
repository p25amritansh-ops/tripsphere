"use client";
import { BedDouble, Bus, CarTaxiFront, Eye, EyeOff, Plane, Plus, TrainFront, Trash2 } from "lucide-react";
import { useState } from "react";
import { ApiError, call } from "@/lib/client";
import { stamp } from "@/lib/format";
import { Empty, Notice } from "./ui";

export interface Booking { id: string; type: "train" | "flight" | "hotel" | "bus" | "cab"; provider: string; reference: string; details: { number?: string; from?: string; to?: string; note?: string }; startsAt: string; endsAt: string | null; status: string | null; statusCheckedAt: string | null }
const TYPE = {
  train: { icon: TrainFront, label: "Train", ref: "PNR (10 digits)", check: ["Check PNR on Indian Railways", "https://www.indianrail.gov.in/enquiry/PNR/PnrEnquiry.html"], provider: "IRCTC" },
  flight: { icon: Plane, label: "Flight", ref: "PNR or booking reference", check: null, provider: "" }, hotel: { icon: BedDouble, label: "Hotel", ref: "Confirmation number", check: null, provider: "" },
  bus: { icon: Bus, label: "Bus", ref: "Booking ID", check: null, provider: "" }, cab: { icon: CarTaxiFront, label: "Cab", ref: "Booking ID", check: null, provider: "" },
} as const;
const ist = (s: FormDataEntryValue | null) => (s ? `${s}:00+05:30` : null);

export function Bookings({ tripId, bookings, reload, start }: { tripId: string; bookings: Booking[]; reload: () => void; start: string }) {
  const [adding, setAdding] = useState(false), [type, setType] = useState<Booking["type"]>("train"), [error, setError] = useState(""), [busy, setBusy] = useState(false), [shown, setShown] = useState<string | null>(null);
  const t = TYPE[type];
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setError(""); try { await f(); reload(); return true; } catch (e) { setError((e as ApiError).message); return false; } finally { setBusy(false); } };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const d = new FormData(e.currentTarget), s = (k: string) => String(d.get(k) ?? "").trim() || undefined;
    if (await run(() => call(`/api/trips/${tripId}/bookings`, "POST", { type, provider: s("provider") ?? "", reference: s("reference")?.replace(/\s/g, "") ?? "", startsAt: ist(d.get("startsAt")), endsAt: ist(d.get("endsAt")), details: { number: s("number"), from: s("from"), to: s("to"), note: s("note") } }))) setAdding(false);
  };
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-3xl">Bookings</h2>{!adding && <button type="button" className="btn btn-go" onClick={() => setAdding(true)}><Plus aria-hidden className="size-4" />Add a booking</button>}</div>
      {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}
      {adding && (
        <form onSubmit={submit} className="mb-6 space-y-4 rounded-xl border border-ink p-5">
          <fieldset><legend className="label">Type</legend><div className="flex flex-wrap gap-2">{(Object.keys(TYPE) as Booking["type"][]).map((k) => <label key={k} className="chip"><input type="radio" name="type" className="sr-only" checked={type === k} onChange={() => setType(k)} />{TYPE[k].label}</label>)}</div></fieldset>
          <div key={type} className="grid gap-4 sm:grid-cols-2">
            <label><span className="label">{t.ref}</span><input name="reference" required maxLength={40} autoComplete="off" className="field" inputMode={type === "train" ? "numeric" : undefined} /></label>
            <label><span className="label">{type === "hotel" ? "Hotel name" : "Booked with"}</span><input name="provider" required maxLength={80} defaultValue={t.provider} className="field" /></label>
            <label><span className="label">{type === "hotel" ? "Check-in" : "Departure"}</span><input name="startsAt" type="datetime-local" required defaultValue={`${start}T${type === "hotel" ? "12:00" : "08:00"}`} className="field" /></label>
            <label><span className="label">{type === "hotel" ? "Checkout" : "Arrival (optional)"}</span><input name="endsAt" type="datetime-local" required={type === "hotel"} className="field" /></label>
            {type !== "hotel" && <><label><span className="label">{type === "train" ? "Train number and name" : type === "flight" ? "Flight number" : "Vehicle or service"}</span><input name="number" maxLength={30} className="field" /></label><label><span className="label">{type === "train" ? "Boarding station" : "From"}</span><input name="from" maxLength={60} className="field" /></label><label><span className="label">To</span><input name="to" maxLength={60} className="field" /></label></>}
            <label><span className="label">Note (optional)</span><input name="note" maxLength={300} className="field" /></label>
          </div>
          <p className="small">Times are Indian Standard Time. References are encrypted and never included when you share a trip. Don&apos;t add passwords, card numbers or ID numbers.</p>
          <div className="flex gap-2"><button className="btn btn-coach" disabled={busy}>Save booking</button><button type="button" className="btn btn-line" onClick={() => setAdding(false)}>Cancel</button></div>
        </form>
      )}
      {!bookings.length && !adding && <Empty title="No bookings yet">Book on IRCTC, an airline or a hotel site, then add the reference here. We&apos;ll remind you before each one.</Empty>}
      <ul className="space-y-4">
        {bookings.map((b) => {
          const k = TYPE[b.type], Icon = k.icon, open = shown === b.id;
          return (
            <li key={b.id} className="perforated rounded-b-xl bg-mist px-5 pt-6 pb-4">
              <div className="flex flex-wrap items-start gap-4"><Icon aria-hidden className="mt-1 size-6 text-coach" />
                <div className="min-w-0 flex-1"><h3 className="text-xl">{b.type === "hotel" ? b.provider : [k.label, b.details.number].filter(Boolean).join(" ")}</h3>{(b.details.from || b.details.to) && <p>{[b.details.from, b.details.to].filter(Boolean).join(" to ")}</p>}<p className="num text-soft">{stamp(b.startsAt)}{b.endsAt && ` to ${stamp(b.endsAt)}`}{b.type !== "hotel" && `, ${b.provider}`}</p>{b.details.note && <p className="small">{b.details.note}</p>}</div>
                <p className="num flex items-center gap-1 text-lg font-bold tracking-wide">{open ? b.reference : `•••• ${b.reference.slice(-3)}`}<button type="button" className="grid size-10 place-items-center rounded-md hover:bg-white" aria-label={open ? "Hide reference" : "Show reference"} onClick={() => setShown(open ? null : b.id)}>{open ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}</button></p>
              </div>
              <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-line pt-3">
                <form className="flex flex-1 flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); const status = String(new FormData(e.currentTarget).get("status")); run(() => call(`/api/bookings/${b.id}`, "PATCH", { status })); }}><label className="small">Status you last saw<input name="status" key={b.status} required maxLength={60} defaultValue={b.status ?? ""} placeholder={b.type === "train" ? "CNF B2 34 or WL 12" : "Confirmed"} className="field mt-0.5 block w-56" /></label><button className="btn btn-line" disabled={busy}>Update</button>{b.statusCheckedAt && <span className="small self-center">You entered this {stamp(b.statusCheckedAt)}</span>}</form>
                {k.check && <a className="btn-text" href={k.check[1]} target="_blank" rel="noopener noreferrer">{k.check[0]}</a>}
                <button type="button" className="btn-text text-stop" disabled={busy} onClick={() => confirm(`Delete this ${k.label.toLowerCase()} booking from your trip? This doesn't cancel it with the provider.`) && run(() => call(`/api/bookings/${b.id}`, "DELETE"))}><Trash2 aria-hidden className="size-4" />Delete</button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
