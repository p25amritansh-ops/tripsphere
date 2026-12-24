"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MONTHS } from "@/lib/format";
import { TAGS, type Photo as P, type Tag } from "@/lib/types";
import { PlaceInput } from "./place-input";
import { SaveButton } from "./save-button";
import { Board, Photo } from "./ui";
interface Item { slug: string; name: string; hindi?: string; local?: string; state: string; tagline: string; image?: P; bestMonths: number[]; idealDays: [number, number]; tags: Record<string, number> }
const span = (m: number[]) => { const start = m.find((x) => !m.includes(x === 1 ? 12 : x - 1)), end = m.find((x) => !m.includes(x === 12 ? 1 : x + 1)); return start && end ? `${MONTHS[start - 1]} to ${MONTHS[end - 1]}` : "All year"; };
export function ExploreList({ items, initial }: { items: Item[]; initial: Tag | null }) {
  const [tag, setTag] = useState<Tag | null>(initial), [state, setState] = useState(""), [n, setN] = useState(24), router = useRouter();
  const states = [...new Set(items.map((d) => d.state))].sort();
  const shown = items.filter((d) => (!tag || d.tags[tag] > 0) && (!state || d.state === state)).sort((a, b) => (tag ? b.tags[tag] - a.tags[tag] : 0));
  return (
    <>
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2"><PlaceInput label="Search any Indian city" placeholder="Pondicherry" value={null} onPick={(p) => p && router.push(`/destinations/${p.slug}`)} /><label className="block"><span className="label">State or union territory</span><select className="field" value={state} onChange={(e) => setState(e.target.value)}><option value="">All of India</option>{states.map((s) => <option key={s}>{s}</option>)}</select></label></div>
      <div className="my-6 flex flex-wrap gap-2" role="group" aria-label="Filter by interest"><button type="button" className="chip" aria-pressed={!tag} onClick={() => setTag(null)}>Everything</button>{TAGS.map((t) => <button key={t} type="button" className="chip capitalize" aria-pressed={tag === t} onClick={() => setTag(t)}>{t}</button>)}</div>
      <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"><AnimatePresence mode="popLayout" initial={false}>{shown.slice(0, n).map((d) => (
        <motion.li layout key={d.slug} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.35, ease: [0.22, 0.8, 0.24, 1] }}>
          <Link href={`/destinations/${d.slug}`} className="group block"><Photo image={d.image} alt={`${d.name}, ${d.state}`} className="h-60 rounded-xl" /><span className="relative -mt-9 block pl-3"><Board as="h2" size="sm" name={d.name} hindi={d.hindi} local={d.local} className="transition-transform group-hover:-translate-y-1" /></span><span className="mt-2 block text-lg leading-snug font-medium">{d.tagline}</span></Link>
          <div className="mt-1 flex items-center justify-between"><p className="small">Best {span(d.bestMonths)}, {d.idealDays.join(" to ")} days{tag && `, ${d.tags[tag]} ${tag} stop${d.tags[tag] > 1 ? "s" : ""}`}</p><SaveButton place={{ key: `dest-${d.slug}`, kind: "destination", name: d.name, destination: d.name }} /></div>
        </motion.li>
      ))}</AnimatePresence></ul>
      {!shown.length && <p className="text-lg text-soft">No places here match that interest. Pick another interest or state.</p>}
      {shown.length > n && <button type="button" className="btn btn-line mt-10" onClick={() => setN(n + 24)}>Show more of {shown.length} places</button>}
    </>
  );
}
