"use client";
import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { recent } from "@/lib/client";
import { clsx } from "@/lib/clsx";
import { MONTHS } from "@/lib/format";
import type { Photo as P } from "@/lib/types";
import { AskButton } from "./assistant";
import type { Greeting } from "@/data/states";
import { Board, Photo, Welcome } from "./ui";

export interface Stop { slug: string; name: string; hindi?: string; local?: string; state: string; tagline: string; elevation?: number; image?: P; bestMonths: number[]; monsoon: number[]; idealDays: [number, number]; top: string[]; greeting: Greeting }

const REDUCED = "(prefers-reduced-motion: reduce)";
// Motion's useReducedMotion differs between server and first client render, and React then keeps the server's classes.
const useStill = () => useSyncExternalStore((f) => { const m = matchMedia(REDUCED); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => matchMedia(REDUCED).matches, () => false);

/** A coach window. The view slides past and the train pulls in at the next station. */
export function CoachWindow({ stops }: { stops: Stop[] }) {
  const [i, setI] = useState(0), [paused, setPaused] = useState(false), still = useStill(), s = stops[i];
  useEffect(() => { if (paused || still) return; const t = setInterval(() => document.visibilityState === "visible" && setI((x) => (x + 1) % stops.length), 5200); return () => clearInterval(t); }, [paused, still, stops.length]);
  return (
    <div className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="relative h-64 overflow-hidden rounded-[2rem] border-[10px] border-[#c9d2e3] bg-night shadow-[inset_0_0_0_4px_#14161c,0_20px_50px_-20px_#000] sm:h-96 lg:h-[34rem]">
        <AnimatePresence initial={false}>
          <motion.div key={s.slug} className="absolute inset-0" initial={{ x: "101%" }} animate={{ x: 0 }} exit={{ x: "-101%" }} transition={{ duration: 1.25, ease: [0.65, 0, 0.2, 1] }}>
            <motion.div className="size-full" initial={{ scale: 1.12, x: 28 }} animate={{ scale: 1.12, x: -28 }} transition={{ duration: 7, ease: "linear" }}><Photo image={s.image} alt={`${s.name}, ${s.state}`} credit={false} eager className="size-full" /></motion.div>
          </motion.div>
        </AnimatePresence>
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 bg-[#c9d2e3] shadow-md" />
        <span aria-hidden className="pointer-events-none absolute inset-0 bg-linear-120 from-white/25 via-transparent via-35%" />
      </div>
      <div className="relative z-10 -mt-20 flex justify-center px-3 sm:-mt-24" aria-live="off">
        <Link href={`/destinations/${s.slug}`} aria-label={`Explore ${s.name}`} className="[perspective:900px]">
          <AnimatePresence mode="popLayout" initial={false}><motion.div key={s.slug} initial={{ rotateX: -80, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} exit={{ rotateX: 70, opacity: 0 }} transition={{ duration: 0.5, delay: 0.35 }}><Board name={s.name} hindi={s.hindi} local={s.local} elevation={s.elevation} size="lg" /></motion.div></AnimatePresence>
        </Link>
      </div>
      <Welcome greeting={s.greeting} name={s.name} className="mt-4 text-center text-2xl" />
      {s.image?.author && <p className="mt-2 truncate text-center text-[0.8rem] text-white/75">Photo: {s.image.author}, {s.image.license}</p>}
    </div>
  );
}

/** Scroll runs the line: stations slide in from the right while the train holds its place. */
export function TheLine({ stops }: { stops: Stop[] }) {
  const section = useRef<HTMLElement>(null), track = useRef<HTMLDivElement>(null), [shift, setShift] = useState(0), [near, setNear] = useState(0), still = useStill();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] }), smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 28, restDelta: 0.0005 }), x = useTransform(smooth, [0, 1], [0, -shift]), rail = useTransform(x, (v) => `${v}px 0`);
  useEffect(() => { const fit = () => track.current && setShift(Math.max(0, track.current.scrollWidth - innerWidth)); fit(); addEventListener("resize", fit); return () => removeEventListener("resize", fit); }, []);
  useMotionValueEvent(smooth, "change", (v) => setNear(Math.round(v * (stops.length - 1))));
  const card = (s: Stop, i: number, on = true) => (
    <Link href={`/destinations/${s.slug}`} className="group block w-72 sm:w-80" onFocus={() => { const el = section.current; if (el && shift && getComputedStyle(el.firstElementChild!).position === "sticky") scrollTo({ top: el.offsetTop + (i / (stops.length - 1)) * (el.offsetHeight - innerHeight) }); }}>
      <Photo image={s.image} alt={`${s.name}, ${s.state}`} className={clsx("h-60 rounded-t-xl transition-[filter] duration-500 lg:h-[38vh]", !on && "lg:grayscale-60")} />
      <div className="bg-white px-4 pt-3 pb-4 text-ink"><p className="min-h-12 leading-snug font-medium">{s.tagline}</p><p className="small mt-1">{s.idealDays[0]} to {s.idealDays[1]} days. Known for {s.top[0]}</p></div>
      <span aria-hidden className="mx-auto block h-6 w-1.5 bg-[#8d9abb]" />
      <div className="text-center"><Board name={s.name} hindi={s.hindi} local={s.local} size="sm" className={clsx("transition-transform duration-300 group-hover:-translate-y-1", on && "lg:scale-110")} /></div>
    </Link>
  );
  return (
    <section ref={section} aria-labelledby="line" className={clsx("on-dark bg-night text-white", !still && "lg:h-[420vh]")}>
      <div className={clsx("overflow-hidden py-14 lg:flex lg:flex-col lg:justify-center lg:py-0", still ? "lg:py-14" : "lg:sticky lg:top-0 lg:h-dvh")}>
        <div className="wrap mb-6 flex flex-wrap items-end justify-between gap-4"><h2 id="line" className="max-w-xl text-4xl lg:text-5xl">Ten stops, from the Arabian Sea to the Himalaya</h2><Link href="/explore" className="btn btn-go">See all destinations</Link></div>
        <div className={clsx("overflow-x-auto pb-2", !still && "lg:overflow-visible")}>
          <motion.div ref={track} style={still ? undefined : { x }} className="flex w-max gap-6 px-4 max-lg:transform-none! sm:gap-10 sm:px-8 lg:pr-[30vw] lg:pl-[22vw]">{stops.map((s, i) => <div key={s.slug}>{card(s, i, still || i === near)}</div>)}</motion.div>
        </div>
        <div className="relative mt-5">
          <motion.div aria-hidden style={still ? undefined : { backgroundPosition: rail }} className="rails text-[#8d9abb]" />
          <Train className="absolute bottom-3 left-4 hidden w-56 lg:block" />
        </div>
      </div>
    </section>
  );
}
function Train({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 280 70" aria-hidden className={className}>
      <path d="M8 56V22c0-6 4-10 10-10h178c28 0 52 14 68 38 3 4 0 8-5 8H12c-2 0-4-1-4-2Z" fill="#ffcb0f" stroke="#14161c" strokeWidth="3" /><path d="M8 42h250" stroke="#1d3f94" strokeWidth="8" />
      <path d="M206 19c17 2 31 9 41 20h-35c-4 0-6-2-6-6Z" fill="#14161c" />{[22, 52, 82, 112, 142, 172].map((x) => <rect key={x} x={x} y="20" width="22" height="14" rx="3" fill="#14161c" />)}
      {[36, 60, 200, 224].map((x) => <circle key={x} cx={x} cy="60" r="8" fill="#14161c" stroke="#c9d2e3" strokeWidth="3" />)}
    </svg>
  );
}

const flaps = (t: string, d: number) => [...t].map((c, i) => <span key={i} className="flap" style={{ animationDelay: `${d + i * 22}ms` }}>{c === " " ? "\u00a0" : c}</span>);
/** Departure board: what is in season in a chosen month. */
export function SeasonBoard({ stops, month: now }: { stops: Stop[]; month: number }) {
  const [month, setMonth] = useState(now), [live, setLive] = useState(false), [all, setAll] = useState(false);
  const rows = stops.map((s) => ({ s, state: s.bestMonths.includes(month) ? 0 : s.monsoon.includes(month) ? 2 : 1 })).sort((a, b) => a.state - b.state);
  const STATE = [["In season", "bg-[#3ddc84]"], ["Off peak", "bg-[#f0920a]"], ["Monsoon", "bg-[#ff6b5a]"]];
  return (
    <motion.div onViewportEnter={() => setLive(true)} viewport={{ once: true, margin: "-15%" }} className="on-dark overflow-hidden rounded-xl border-4 border-[#2a2e38] bg-ink text-white">
      <div className="flex gap-1 overflow-x-auto border-b border-white/15 p-2" role="group" aria-label="Month">{MONTHS.map((m, i) => <button key={m} type="button" aria-pressed={month === i + 1} onClick={() => setMonth(i + 1)} className="min-h-10 shrink-0 flex-1 rounded-md px-3 font-semibold text-white/80 hover:bg-white/10 aria-pressed:bg-board aria-pressed:text-ink">{m}</button>)}</div>
      <table className="w-full text-left"><thead className="text-[0.9rem] text-white/75"><tr><th scope="col" className="px-4 pt-3 font-medium sm:px-6">Destination</th><th scope="col" className="hidden pt-3 font-medium md:table-cell">Known for</th><th scope="col" className="hidden pt-3 font-medium sm:table-cell">Days</th><th scope="col" className="px-4 pt-3 font-medium sm:px-6">Season</th></tr></thead>
        <tbody>{rows.slice(0, all ? undefined : 12).map(({ s, state }, r) => (
          <tr key={`${month}-${s.slug}`} className="border-b border-white/10 last:border-0">
            <th scope="row" className="px-4 py-2.5 sm:px-6"><Link href={`/destinations/${s.slug}`} className="text-xl font-bold text-board uppercase [font-stretch:85%] hover:underline sm:text-2xl"><span className="sr-only">{s.name}</span><span aria-hidden>{live && r < 12 ? flaps(s.name, r * 60) : s.name}</span></Link></th>
            <td className="hidden md:table-cell">{s.top.slice(0, 2).join(", ")}</td><td className="num hidden sm:table-cell">{s.idealDays.join("–")}</td>
            <td className="px-4 whitespace-nowrap sm:px-6"><span className="inline-flex items-center gap-2 font-semibold"><span aria-hidden className={clsx("size-3 rounded-full", STATE[state][1])} />{STATE[state][0]}</span></td>
          </tr>
        ))}</tbody>
      </table>
      {!all && rows.length > 12 && <button type="button" className="w-full border-t border-white/15 py-3 font-semibold text-board hover:bg-white/10" onClick={() => setAll(true)}>Show all {rows.length} destinations</button>}
    </motion.div>
  );
}

export function Recent() {
  const list = recent.use();
  if (!list?.length) return null;
  return <section className="wrap pt-10" aria-label="Recently viewed"><p className="flex flex-wrap items-center gap-2"><span className="font-medium">Pick up where you left off:</span>{list.map((d) => <Link key={d.slug} href={`/destinations/${d.slug}`} className="chip">{d.name}</Link>)}</p></section>;
}
export function AskStrip() {
  const ideas = ["Suggest a honeymoon trip for five days", "Which is better in January, Manali or Kashmir?", "Find vegetarian restaurants in Jaipur", "Cheapest way to reach Delhi from Pune"];
  return <ul className="mt-6 grid gap-3 sm:grid-cols-2">{ideas.map((t, i) => <motion.li key={t} initial={{ y: 24, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: i * 0.07 }}><AskButton text={t} className="group flex w-full items-center justify-between gap-3 rounded-xl border-2 border-ink bg-white px-5 py-4 text-left text-lg font-semibold hover:bg-board">{t}<ArrowRight aria-hidden className="size-5 shrink-0 transition-transform group-hover:translate-x-1" /></AskButton></motion.li>)}</ul>;
}
