import Link from "next/link";
import { AskStrip, CoachWindow, Recent, SeasonBoard, TheLine, type Stop } from "@/components/home";
import { PlanForm } from "@/components/plan-form";
import { Lamp, Photo } from "@/components/ui";
import { todayIST } from "@/lib/format";
import type { Tag } from "@/lib/types";
import { destinations } from "@/server/destinations";

export const revalidate = 3600; // the season board follows the current month

export default function Home() {
  const stops: Stop[] = destinations.map((d) => ({ slug: d.slug, name: d.name, hindi: d.hindi, local: d.local, state: d.state, tagline: d.tagline, elevation: d.elevation, image: d.image, bestMonths: d.bestMonths, monsoon: d.monsoon, idealDays: d.idealDays, top: d.attractions.slice(0, 3).map((a) => a.name), greeting: d.greeting })), featured = stops.slice(0, 10);
  const scene = (slug: string, name: string) => destinations.find((d) => d.slug === slug)?.attractions.find((a) => a.name === name)?.image;
  const moods: [Tag, string, ReturnType<typeof scene>, string][] = [
    ["beach", "Beaches", scene("goa", "Palolem Beach"), "sm:col-span-2 sm:row-span-2"], ["historical", "Forts and palaces", scene("jaipur", "Amber Fort"), "sm:col-span-2"], ["adventure", "Mountains and adventure", scene("manali", "Solang Valley"), ""], ["religious", "Temples and ghats", scene("varanasi", "Dashashwamedh Ghat"), ""],
  ];
  return (
    <>
      <section className="on-dark coach-side pb-14 text-white">
        <div className="wrap grid items-center gap-x-12 gap-y-10 pt-8 lg:grid-cols-[minmax(0,33rem)_minmax(0,1fr)] lg:pt-12">
          <div className="order-2 lg:order-1">
            <h1 className="text-5xl sm:text-6xl">One plan for the whole trip</h1>
            <p className="mt-4 max-w-lg text-xl text-white/95">Compare train, flight and road. Get a day-by-day itinerary that fits the map, the weather and your budget.</p>
            <div className="mt-6 rounded-2xl bg-white p-5 text-ink shadow-2xl sm:p-6"><PlanForm compact /></div>
          </div>
          <div className="order-1 lg:order-2"><CoachWindow stops={featured} /></div>
        </div>
      </section>
      <Recent />
      <section className="wrap py-20" aria-labelledby="season"><h2 id="season" className="text-4xl lg:text-5xl">Where to go, by month</h2><p className="mt-3 mb-7 max-w-2xl text-lg text-soft">Off peak often means lower prices and fewer people. Monsoon means checking roads and sea conditions first.</p><SeasonBoard stops={stops.map((s) => ({ ...s, image: undefined }))} month={+todayIST().slice(5, 7)} /></section>
      <TheLine stops={featured} />
      <section className="wrap py-20" aria-labelledby="mood"><h2 id="mood" className="mb-7 text-4xl lg:text-5xl">Start with what you like</h2>
        <ul className="grid auto-rows-[13rem] gap-4 sm:grid-cols-4">{moods.map(([tag, label, image, span]) => <li key={tag} className={span}><Link href={`/explore?tag=${tag}`} className="group relative block size-full overflow-hidden rounded-xl"><Photo image={image} alt="" className="size-full transition-transform duration-700 group-hover:scale-105" /><span className="absolute top-4 left-4 rounded-sm border-2 border-ink bg-board px-3 py-1 text-lg font-bold">{label}</span></Link></li>)}</ul>
      </section>
      <section className="bg-mist py-20" aria-labelledby="ask"><div className="wrap"><h2 id="ask" className="text-4xl lg:text-5xl">Or just ask</h2><p className="mt-3 max-w-2xl text-lg text-soft">The assistant looks up routes, weather and places before it answers, and can build or change a plan for you.</p><AskStrip /></div></section>
      <section className="wrap grid gap-10 py-20 lg:grid-cols-[1fr_1.4fr]" aria-labelledby="signals"><h2 id="signals" className="text-4xl lg:text-5xl">Every price carries a signal</h2>
        <dl className="space-y-6 text-lg"><div><dt className="text-xl"><Lamp kind="live">Live</Lamp></dt><dd className="mt-1 text-soft">Came from a provider, with its name and the time we fetched it.</dd></div><div><dt className="text-xl"><Lamp kind="estimate">Estimate</Lamp></dt><dd className="mt-1 text-soft">Worked out from distance and typical rates. Good for planning, but check before you pay.</dd></div><div><dt className="text-xl"><Lamp kind="snapshot">Listed</Lamp></dt><dd className="mt-1 text-soft">The place is in a public directory. We don&apos;t have a price or rating, so we don&apos;t show one.</dd></div></dl>
      </section>
    </>
  );
}
