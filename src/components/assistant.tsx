"use client";
import { ArrowUp, MessageCircle, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { call, draft, openPlan } from "@/lib/client";
import { clsx } from "@/lib/clsx";
import type { Inputs, Plan, Tag } from "@/lib/types";

type Action = { type: "plan"; label: string; inputs: Inputs } | { type: "replan-day"; label: string; index: number; interests: Tag[] };
interface Msg { role: "user" | "assistant"; content: string; actions?: Action[]; sources?: { label: string; url: string }[]; failed?: boolean }
const IDEAS = ["Plan a three-day trip to Goa from Nagpur under ₹20,000", "Which is better in January, Manali or Kashmir?", "Cheapest way to reach Delhi from Pune", "Suggest a honeymoon trip for five days"];

export function Assistant() {
  const [open, setOpen] = useState(false), [msgs, setMsgs] = useState<Msg[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), router = useRouter(), input = useRef<HTMLTextAreaElement>(null), end = useRef<HTMLDivElement>(null), send = useRef<(t: string) => void>(() => {});
  const ask = async (t: string) => {
    if (!t.trim() || busy) return;
    const next: Msg[] = [...msgs.filter((m) => !m.failed), { role: "user", content: t.trim() }];
    setMsgs(next); setText(""); setBusy(true);
    let turns = next.slice(-13).map(({ role, content }) => ({ role, content: content.slice(0, 2000) })); while (turns[0].role !== "user") turns = turns.slice(1);
    try { const r = await call<{ text: string; actions: Action[]; sources: Msg["sources"] }>("/api/assistant", "POST", { messages: turns, plan: openPlan.get()?.plan ?? null }); setMsgs([...next, { role: "assistant", content: r.text, actions: r.actions, sources: r.sources }]); }
    catch (e) { setMsgs([...next, { role: "assistant", content: (e as Error).message, failed: true }]); }
    setBusy(false);
  };
  const act = async (a: Action) => {
    setBusy(true);
    try {
      if (a.type === "plan") { draft.set(await call<Plan>("/api/plan", "POST", a.inputs)); router.push("/itinerary"); setMsgs((m) => [...m, { role: "assistant", content: "Your plan is open. Ask me to change any day." }]); }
      else {
        const o = openPlan.get(); if (!o) throw new Error("Open the trip first, then try again.");
        const { days } = await call<{ days: Plan["days"] }>("/api/plan/day", "POST", { plan: o.plan, index: a.index, interests: a.interests, seed: 1 + Math.floor(Math.random() * 999) });
        o.change({ ...o.plan, days }); setMsgs((m) => [...m, { role: "assistant", content: `Day ${a.index + 1} now has ${days[a.index].items.filter((x) => x.kind === "sight").map((x) => x.title).join(", ") || "no sights that fit"}.` }]);
      }
    } catch (e) { setMsgs((m) => [...m, { role: "assistant", content: (e as Error).message, failed: true }]); }
    setBusy(false);
  };
  useEffect(() => { send.current = ask; });
  useEffect(() => { const on = (e: Event) => { setOpen(true); const t = (e as CustomEvent<string | undefined>).detail; if (t) send.current(t); }; addEventListener("tripsphere:ask", on); return () => removeEventListener("tripsphere:ask", on); }, []);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);
  return (
    <div className="no-print">
      {!open && <button type="button" onClick={() => setOpen(true)} className="btn btn-coach fixed right-4 bottom-20 z-30 shadow-lg sm:bottom-6"><MessageCircle aria-hidden className="size-5" />Ask</button>}
      <AnimatePresence>
        {open && (
          <motion.section role="dialog" aria-label="Travel assistant" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} transition={{ duration: 0.25 }} onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] flex-col rounded-t-2xl border border-ink bg-white shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:h-[36rem] sm:max-h-[calc(100dvh-3rem)] sm:w-[25rem] sm:rounded-2xl">
            <header className="flex items-center justify-between rounded-t-2xl bg-board py-2 pr-2 pl-4 print:hidden"><h2 className="text-xl">Travel assistant</h2><button type="button" aria-label="Close" className="grid size-10 place-items-center rounded-lg hover:bg-board-deep" onClick={() => setOpen(false)}><X aria-hidden /></button></header>
            <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
              {!msgs.length && <><p>Ask about a destination, how to get there, or your open plan.</p><ul className="space-y-2">{IDEAS.map((t) => <li key={t}><button type="button" className="w-full rounded-lg border border-line px-3 py-2 text-left hover:border-ink" onClick={() => ask(t)}>{t}</button></li>)}</ul></>}
              {msgs.map((m, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={clsx("max-w-[92%] rounded-xl px-3.5 py-2.5 whitespace-pre-line", m.role === "user" ? "ml-auto bg-coach text-white" : m.failed ? "bg-[#fdecea] text-[#7d1a10]" : "bg-mist")}>
                  {m.content}
                  {m.actions?.map((a) => <button key={a.label} type="button" disabled={busy} className="btn btn-go mt-3 w-full" onClick={() => act(a)}>{a.label}</button>)}
                  {!!m.sources?.length && <p className="small mt-2">Source: {m.sources.map((s, j) => <span key={s.url}>{j > 0 && ", "}<a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></span>)}</p>}
                </motion.div>
              ))}
              {busy && <p className="text-soft">Checking<span aria-hidden className="lamp-live">…</span></p>}
              <div ref={end} />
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
export const AskButton = ({ text, children, className }: { text?: string; children: React.ReactNode; className?: string }) => <button type="button" className={className} onClick={() => dispatchEvent(new CustomEvent("tripsphere:ask", { detail: text }))}>{children}</button>;
