"use client";
import { RotateCcw } from "lucide-react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect } from "react";
import { budget } from "@/lib/budget";
import { clsx } from "@/lib/clsx";
import { inr } from "@/lib/format";
import { STYLES, type Plan, type Style } from "@/lib/types";
import { Lamp } from "./ui";

export const STYLE_NAME = { budget: "Budget-friendly", balanced: "Balanced", premium: "Premium" };
export function Rupees({ value, className }: { value: number; className?: string }) {
  const v = useMotionValue(value), text = useTransform(v, (n) => inr(n));
  useEffect(() => { const c = animate(v, value, { duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.6, ease: "easeOut" }); return () => c.stop(); }, [value, v]);
  return <motion.span className={clsx("num", className)}>{text}</motion.span>;
}

export function BudgetTable({ plan, onChange, onStyle, readOnly }: { plan: Plan; onChange: (p: Plan) => void; onStyle: (s: Style) => void; readOnly?: boolean }) {
  const b = budget(plan), limit = plan.inputs.budget, over = limit ? b.perPerson - limit : 0, biggest = Math.max(...b.lines.map((l) => l.amount), 1), people = plan.inputs.adults + plan.inputs.children;
  const setLine = (key: string, v: number | null) => { const o = { ...plan.overrides }; if (v == null) delete o[key]; else o[key] = v; onChange({ ...plan, overrides: o }); };
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div>
        <div className="mb-6 grid gap-3 sm:grid-cols-3" role="group" aria-label="Spending level">
          {STYLES.map((s) => { const on = s === plan.inputs.style, t = budget(plan, s); return <button key={s} type="button" disabled={readOnly} aria-pressed={on} onClick={() => onStyle(s)} className={clsx("rounded-xl border-2 p-4 text-left transition-colors", on ? "border-ink bg-board" : "border-line bg-white hover:border-ink")}><span className="block font-semibold">{STYLE_NAME[s]}</span><span className="num block text-2xl font-bold">{inr(t.perPerson)}</span><span className={clsx("text-[0.9rem]", on ? "text-ink" : "text-soft")}>per person</span></button>; })}
        </div>
        <table className="w-full text-left">
          <caption className="sr-only">Estimated cost of the trip for {people} travellers</caption>
          <thead><tr className="border-b-2 border-ink"><th scope="col" className="py-2">Expense</th><th scope="col" className="py-2 text-right">Whole group</th></tr></thead>
          <tbody>{b.lines.map((l) => (
            <tr key={l.key} className="border-b border-line align-top">
              <th scope="row" className="py-3 pr-4 font-semibold">{l.label}<span className="small block font-normal">{l.basis}</span><span aria-hidden className="mt-1.5 block h-1.5 max-w-sm rounded-full bg-mist"><motion.span className="block h-full rounded-full bg-coach" animate={{ width: `${(l.amount / biggest) * 100}%` }} initial={false} transition={{ duration: 0.5 }} /></span></th>
              <td className="num py-3 text-right font-semibold">{readOnly ? inr(l.amount) : <span className="inline-flex items-center gap-1">{l.edited && <button type="button" aria-label={`Reset ${l.label} to the estimate`} className="grid size-9 place-items-center rounded-md text-coach hover:bg-mist" onClick={() => setLine(l.key, null)}><RotateCcw aria-hidden className="size-4" /></button>}₹<input key={`${l.key}${l.amount}`} aria-label={`${l.label} in rupees`} type="number" inputMode="numeric" min={0} className="field no-spin num w-28 text-right font-semibold" defaultValue={l.amount} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} onBlur={(e) => { const n = Math.round(+e.target.value); if (e.target.value === "" || n < 0 || n > 1e7 || !Number.isFinite(n)) e.target.value = String(l.amount); else if (n !== l.amount) setLine(l.key, n); }} /></span>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <aside className="on-dark h-fit rounded-xl bg-night p-6 text-white lg:sticky lg:top-24">
        <Lamp kind="estimate" dark>Planning estimate</Lamp>
        <p className="mt-3">Total for {people}</p><Rupees value={b.total} className="block text-5xl leading-none font-extrabold text-board [font-stretch:80%]" />
        <dl className="num mt-5 space-y-1.5"><div className="flex justify-between"><dt>Per person</dt><dd className="font-semibold">{inr(b.perPerson)}</dd></div><div className="flex justify-between"><dt>Group, per day</dt><dd className="font-semibold">{inr(b.perDay)}</dd></div></dl>
        {!readOnly && <label className="mt-5 block">Your limit per person, ₹<input type="number" inputMode="numeric" min={500} className="field mt-1" key={limit ?? "none"} defaultValue={limit ?? ""} placeholder="Set a limit" onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} onBlur={(e) => { const n = Math.round(+e.target.value), v = n >= 500 && n <= 1e6 ? n : undefined; if (v !== limit) onChange({ ...plan, inputs: { ...plan.inputs, budget: v } }); }} /></label>}
        {limit && <p className={clsx("mt-4 rounded-lg px-3 py-2 font-medium text-ink", over > 0 ? "bg-[#ffd9d3]" : "bg-[#d3f2df]")}>{over > 0 ? `${inr(over)} per person over your limit. ${plan.inputs.style === "budget" ? "Try a cheaper stay, a cheaper way to travel or fewer days." : "Try a cheaper stay or a lower spending level."}` : `${inr(-over)} per person to spare.`}</p>}
      </aside>
    </div>
  );
}
