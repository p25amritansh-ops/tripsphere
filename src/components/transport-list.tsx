"use client";
import { Bike, Bus, CarFront, CarTaxiFront, Check, ExternalLink, KeyRound, Plane, TrainFront } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { clsx } from "@/lib/clsx";
import { hm, inr, range, stamp } from "@/lib/format";
import { AIRLINES, groupCost } from "@/lib/transport";
import type { Mode, TransportOption } from "@/lib/types";
import { Empty, Lamp } from "./ui";

export const MODE: Record<Mode, { icon: typeof Plane; group: "Train" | "Flight" | "Road" }> = {
  train: { icon: TrainFront, group: "Train" }, flight: { icon: Plane, group: "Flight" }, bus: { icon: Bus, group: "Road" }, car: { icon: CarFront, group: "Road" }, cab: { icon: CarTaxiFront, group: "Road" }, selfdrive: { icon: KeyRound, group: "Road" }, bike: { icon: Bike, group: "Road" },
};
const time = (iso: string) => new Date(iso.slice(0, 19) + "Z").toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }); // providers send local airport time

export function TransportList({ options, people, chosen, onChoose }: { options: TransportOption[]; people: number; chosen?: string; onChoose?: (id: string) => void }) {
  const [sort, setSort] = useState<"cost" | "time">("cost"), [direct, setDirect] = useState(false), [ac, setAc] = useState(false), [airline, setAirline] = useState("");
  if (!options.length) return <Empty title="No long-distance travel needed">These places are close enough for a local cab, bus or auto-rickshaw.</Empty>;
  const airlines = [...new Set(options.flatMap((o) => o.flight?.airline ?? []))], longest = Math.max(...options.map((o) => o.mins));
  const real = options.filter((o) => o.kind !== "test"), least = (f: (o: TransportOption) => number) => [...real].sort((a, b) => f(a) - f(b))[0]?.id, cheapest = least((o) => groupCost(o, people)), fastest = least((o) => o.mins), quickTrain = least((o) => (o.mode === "train" ? o.mins : Infinity));
  const shown = options.filter((o) => (!direct || !o.flight || !o.flight.stops) && (!ac || o.id !== "train-SL") && (!airline || !o.flight || o.flight.airline === airline)).sort((a, b) => (sort === "cost" ? groupCost(a, people) - groupCost(b, people) : a.mins - b.mins));
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Sort by" className="flex gap-2"><button type="button" className="chip" aria-pressed={sort === "cost"} onClick={() => setSort("cost")}>Cheapest</button><button type="button" className="chip" aria-pressed={sort === "time"} onClick={() => setSort("time")}>Fastest</button></div>
        <label className="chip"><input type="checkbox" className="sr-only" checked={ac} onChange={() => setAc(!ac)} />AC trains only</label>
        {!!airlines.length && <><label className="chip"><input type="checkbox" className="sr-only" checked={direct} onChange={() => setDirect(!direct)} />Direct flights</label><select aria-label="Airline" className="field w-auto" value={airline} onChange={(e) => setAirline(e.target.value)}><option value="">All airlines</option>{airlines.map((a) => <option key={a}>{a}</option>)}</select></>}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        {(["Train", "Flight", "Road"] as const).map((g) => {
          const mine = shown.filter((o) => MODE[o.mode].group === g);
          return (
            <section key={g} aria-labelledby={`g-${g}`}>
              <h3 id={`g-${g}`} className="mb-3 border-b-3 border-ink pb-1.5 text-2xl">{g}</h3>
              {!mine.length && <p className="text-soft">{g === "Flight" ? "No flight estimate. One end has no airport in our list, or the places are too close to fly." : `No ${g.toLowerCase()} options match.`}</p>}
              <ul className="space-y-3">
                {mine.map((o) => {
                  const Icon = MODE[o.mode].icon, on = o.id === chosen;
                  return (
                    <motion.li layout="position" transition={{ duration: 0.35, ease: [0.22, 0.8, 0.24, 1] }} key={o.id} className={clsx("rounded-xl border p-4", on ? "border-ink bg-[#fff8dc] ring-1 ring-ink" : "border-line bg-white")}>
                      <div className="flex items-start gap-3"><Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-coach" /><div className="min-w-0 flex-1"><h4 className="font-semibold">{o.title}</h4>{o.flight && <p className="small num">{time(o.flight.depart)} to {time(o.flight.arrive)}</p>}</div><Lamp kind={o.kind} /></div>
                      <div className="mt-2 flex items-end justify-between gap-3"><p className="num text-xl leading-tight font-bold">{range(o.low, o.high)}<span className="block text-[0.9rem] font-normal text-soft">{o.unit === "person" ? "per person" : "per vehicle"}, one way</span></p><p className="num text-right font-semibold">{hm(o.mins)}{!!o.km && <span className="block text-[0.9rem] font-normal text-soft">{o.km.toLocaleString("en-IN")} km</span>}</p></div>
                      <div aria-hidden className="mt-2 h-1.5 rounded-full bg-mist"><motion.div className="h-full rounded-full bg-coach" initial={{ width: 0 }} whileInView={{ width: `${(o.mins / longest) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.7, ease: [0.22, 0.8, 0.24, 1] }} /></div>
                      {o.kind !== "test" && (o.id === cheapest || o.id === fastest || (o.id === quickTrain && o.id.startsWith("vande"))) && <p className="mt-2 text-[0.95rem] font-semibold text-go">{o.id === cheapest ? "Lowest cost for your group" : o.id === fastest ? "Shortest travel time" : "Fastest train"}</p>}
                      <p className="small mt-2">{o.detail}{o.flight?.baggage && ` ${o.flight.baggage}.`}{o.flight?.refundable != null && (o.flight.refundable ? " Refunds allowed, conditions apply." : " Non-refundable.")}</p>
                      <p className="small mt-1">Source: {o.source}{o.fetchedAt && `, ${stamp(o.fetchedAt)}`}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-1">
                        {o.links.map((l) => <a key={l.url} className="btn-text no-print" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}<ExternalLink aria-hidden className="size-3.5" /></a>)}
                      </div>
                      {onChoose && o.kind !== "test" && <button type="button" className={clsx("btn no-print mt-2 w-full", on ? "bg-ink text-white" : "btn-line")} aria-pressed={on} onClick={() => onChoose(o.id)}>{on ? <><Check aria-hidden className="size-4" /> In your budget</> : `Use this, about ${inr(groupCost(o, people) * 2)} return`}</button>}
                    </motion.li>
                  );
                })}
              </ul>
              {g === "Flight" && !!mine.length && <p className="small mt-3">Airline sites: {AIRLINES.map((a, i) => <span key={a.url}>{i > 0 && ", "}<a className="text-coach underline" href={a.url} target="_blank" rel="noopener noreferrer">{a.label}</a></span>)}</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
