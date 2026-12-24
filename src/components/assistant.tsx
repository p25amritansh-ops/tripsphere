"use client";
import { ArrowUp, MessageCircle, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { call, draft, openPlan } from "@/lib/client";
import { clsx } from "@/lib/clsx";
import type { Edit } from "@/lib/edit";
import type { PlacePhoto } from "@/lib/photo";
import type { Inputs, Plan, Tag } from "@/lib/types";

type Action = { type: "plan"; label: string; inputs: Inputs } | { type: "replan-day"; label: string; index: number; interests: Tag[]; compact?: boolean } | { type: "edit"; label: string; edit: Edit };
interface Msg { role: "user" | "assistant"; content: string; actions?: Action[]; sources?: { label: string; url: string }[]; photos?: PlacePhoto[]; failed?: boolean }
const PLAN_IDEAS = ["Vegetarian only", "Make day 2 less driving-heavy", "Add one more stop on day 1"];
const IDEAS = ["Plan a three-day trip to Goa from Nagpur under ₹20,000", "Which is better in January, Manali or Kashmir?", "Cheapest way to reach Delhi from Pune", "Places to visit in Hyderabad", "Suggest a honeymoon trip for five days"];

export function Assistant() {
  const [open, setOpen] = useState(false), [msgs, setMsgs] = useState<Msg[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), router = useRouter(), input = useRef<HTMLTextAreaElement>(null), list = useRef<HTMLDivElement>(null), send = useRef<(t: string) => void>(() => {});
  const ask = async (t: string) => {
    if (!t.trim() || busy) return;
    const next: Msg[] = [...msgs.filter((m) => !m.failed), { role: "user", content: t.trim() }];
    setMsgs(next); setText(""); setBusy(true);
    let turns = next.slice(-13).map(({ role, content }) => ({ role, content: content.slice(0, 2000) })); while (turns[0].role !== "user") turns = turns.slice(1);
    try { const r = await call<{ text: string; actions: Action[]; sources: Msg["sources"]; photos?: PlacePhoto[] }>("/api/assistant", "POST", { messages: turns, plan: openPlan.get()?.plan ?? null }); setMsgs([...next, { role: "assistant", content: r.text, actions: r.actions, sources: r.sources, photos: r.photos }]); }
    catch (e) { setMsgs([...next, { role: "assistant", content: (e as Error).message, failed: true }]); }
    setBusy(false);
  };
  const act = async (a: Action) => {
    setBusy(true);
    try {
      if (a.type === "plan") { draft.set(await call<Plan>("/api/plan", "POST", a.inputs)); router.push("/itinerary"); setMsgs((m) => [...m, { role: "assistant", content: "Your plan is open. Ask me to change any day." }]); }
      else {
        const o = openPlan.get(); if (!o) throw new Error("Open the trip first, then try again.");
        const { days, inputs, photos } = await call<{ days: Plan["days"]; inputs?: Inputs; photos?: PlacePhoto[] }>("/api/plan/day", "POST", { plan: o.plan, seed: 1 + Math.floor(Math.random() * 999), ...(a.type === "edit" ? { index: null, edit: a.edit } : { index: a.index, interests: a.interests, compact: a.compact }) });
        o.change({ ...o.plan, inputs: inputs ?? o.plan.inputs, days });
        const changed = a.type === "edit" ? [...new Set([...a.edit.add, ...a.edit.remove].map((e) => e.index))].sort() : [a.index];
        const stops = changed.map((i) => `Day ${i + 1} is now ${days[i].items.filter((x) => x.kind === "sight").map((x) => x.title).join(", then ") || "free of sights"}.`);
        if (a.type === "edit" && a.edit.food) { const eat = days.flatMap((d) => d.items).filter((x) => x.kind === "meal" && x.placeId).map((x) => x.title.replace(/^\w+ at /, "")); stops.push(`${a.edit.food === "veg" ? "Lunches and dinners are now vegetarian" : "Meals now include non-vegetarian places"}${eat.length ? `: ${[...new Set(eat)].join(", ")}` : ". The map lists few places here, so ask locally"}.`); }
        setMsgs((m) => [...m, { role: "assistant", content: stops.join("\n"), photos }]);
      }
    } catch (e) { setMsgs((m) => [...m, { role: "assistant", content: (e as Error).message, failed: true }]); }
    setBusy(false);
  };
  useEffect(() => { send.current = ask; });
  useEffect(() => { const on = (e: Event) => { setOpen(true); const t = (e as CustomEvent<string | undefined>).detail; if (t) send.current(t); }; addEventListener("tripsphere:ask", on); return () => removeEventListener("tripsphere:ask", on); }, []);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  // Bring the start of the newest message to the top, so a long reply is read from its first line.
  useEffect(() => { const box = list.current, all = box?.querySelectorAll<HTMLElement>("[data-msg]"), newest = all?.[all.length - 1]; if (box && newest) box.scrollTo({ top: newest.offsetTop - 12, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [msgs, open]);
  return (
    <div className="no-print">
      {!open && <button type="button" onClick={() => setOpen(true)} className="btn btn-coach fixed right-4 bottom-20 z-30 shadow-lg sm:bottom-6"><MessageCircle aria-hidden className="size-5" />Ask</button>}
      <AnimatePresence>
        {open && (
          <motion.section role="dialog" aria-label="Travel assistant" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} transition={{ duration: 0.25 }} onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] flex-col rounded-t-2xl border border-ink bg-white shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:h-[36rem] sm:max-h-[calc(100dvh-3rem)] sm:w-[25rem] sm:rounded-2xl">
            <header className="flex items-center justify-between rounded-t-2xl bg-board py-2 pr-2 pl-4 print:hidden"><h2 className="text-xl">Travel assistant</h2><button type="button" aria-label="Close" className="grid size-10 place-items-center rounded-lg hover:bg-board-deep" onClick={() => setOpen(false)}><X aria-hidden /></button></header>
            <div ref={list} className="relative flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
              {!msgs.length && <><p>Ask about a destination, how to get there, or your open plan.</p><ul className="space-y-2">{(openPlan.get() ? [...PLAN_IDEAS, ...IDEAS.slice(4)] : IDEAS).map((t) => <li key={t}><button type="button" className="w-full rounded-lg border border-line px-3 py-2 text-left hover:border-ink" onClick={() => ask(t)}>{t}</button></li>)}</ul></>}
              {msgs.map((m, i) => (
                <motion.div key={i} data-msg initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={clsx("max-w-[92%] rounded-xl px-3.5 py-2.5 whitespace-pre-line", m.role === "user" ? "ml-auto bg-coach text-white" : m.failed ? "bg-[#fdecea] text-[#7d1a10]" : "bg-mist")}>
                  {!!m.photos?.length && <Photos photos={m.photos} />}
                  {m.content}
                  {m.actions?.map((a) => <button key={a.label} type="button" disabled={busy} className="btn btn-go mt-3 w-full" onClick={() => act(a)}>{a.label}</button>)}
                  {!!m.sources?.length && <p className="small mt-2">Source: {m.sources.map((s, j) => <span key={s.url}>{j > 0 && ", "}<a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></span>)}</p>}
                </motion.div>
              ))}
              {busy && <p className="text-soft">Checking<span aria-hidden className="lamp-live">…</span></p>}
            </div>
            <form className="flex items-end gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
              <textarea ref={input} aria-label="Your question" rows={1} maxLength={2000} className="field max-h-32 resize-none" placeholder="Ask about your trip" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(text); } }} />
              <button className="btn btn-go size-11 shrink-0 px-0" aria-label="Send" disabled={busy || !text.trim()}><ArrowUp aria-hidden /></button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
/** A strip of place photos to swipe through. The credit stays with each photo, as the licences ask. */
const Photos = ({ photos }: { photos: PlacePhoto[] }) => (
  <ul className="-mx-1 mt-1 mb-3 flex snap-x gap-2 overflow-x-auto px-1 pb-1 whitespace-normal">{photos.map((p, i) => (
    <motion.li key={p.name} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(i, 4) * 0.07 }} className={clsx("shrink-0 snap-start", photos.length === 1 ? "w-full" : "w-44")}>
      <a href={p.page} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-lg bg-ink text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.src} alt={p.name} loading="lazy" className="h-28 w-full bg-line object-cover transition-transform duration-500 group-hover:scale-105" />
        <span className="relative block bg-ink px-2 py-1.5"><b className="block truncate leading-tight font-semibold">{p.name}</b><span className="block truncate text-[0.7rem] text-white/75">{p.credit}</span></span>
      </a>
    </motion.li>))}</ul>
);
export const AskButton = ({ text, children, className }: { text?: string; children: React.ReactNode; className?: string }) => <button type="button" className={className} onClick={() => dispatchEvent(new CustomEvent("tripsphere:ask", { detail: text }))}>{children}</button>;
