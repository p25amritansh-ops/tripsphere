import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DestinationSections, LivePanel, Remember } from "@/components/destination";
import { SaveButton } from "@/components/save-button";
import { Board, Photo, Welcome } from "@/components/ui";
import { SPEND } from "@/lib/budget";
import { MONTHS, day, inr, todayIST } from "@/lib/format";
import { getDestination } from "@/server/destinations";
const load = cache((slug: string) => getDestination(decodeURIComponent(slug)));
export async function generateMetadata({ params }: PageProps<"/destinations/[slug]">): Promise<Metadata> { const d = await load((await params).slug); return d ? { title: `${d.name} travel guide`, description: d.tagline } : { title: "Destination not found" }; }
export default async function Page({ params }: PageProps<"/destinations/[slug]">) {
  const d = await load((await params).slug);
  if (!d) notFound();
  const month = +todayIST().slice(5, 7), season = d.monsoon.includes(month) ? "monsoon" : month >= 3 && month <= 6 ? "summer" : "winter", s = SPEND.budget, m = SPEND.balanced;
  return (
    <>
      <Remember slug={d.slug} name={d.name} />
      <section className="on-dark relative isolate overflow-hidden bg-night text-white"><Photo image={d.image ?? d.attractions.find((a) => a.image)?.image} alt="" eager className="absolute! inset-0 -z-10 size-full opacity-60" />
        <div className="wrap pt-28 pb-10 sm:pt-44"><Welcome greeting={d.greeting} name={d.name} className="mb-5 text-3xl [text-shadow:0_1px_8px_#000] sm:text-4xl" /><Board as="h1" size="lg" name={d.name} hindi={d.hindi} local={d.local} elevation={d.elevation} /><p className="mt-6 max-w-2xl text-2xl font-semibold [text-shadow:0_1px_8px_#000]">{d.tagline}</p><div className="mt-5 flex flex-wrap gap-3"><Link className="btn btn-go text-lg" href={`/plan?to=${d.slug}`}>Plan a trip here</Link><SaveButton dark place={{ key: `dest-${d.slug}`, kind: "destination", name: d.name, destination: d.name }} /></div></div>
      </section>
      <div className="wrap grid gap-10 py-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section><h2 className="text-3xl">Overview</h2><p className="mt-3 text-lg">{d.about}</p><p className="small mt-2">From <a className="underline" href={d.url} target="_blank" rel="noopener noreferrer">{d.url.includes("wikipedia") ? "Wikipedia, CC BY-SA" : "Incredible India"}</a>, checked {day(d.fetchedAt, { day: "numeric", month: "short", year: "numeric" })}.</p>
          <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {!!d.bestMonths.length && <div><dt className="small">Best months</dt><dd className="text-lg font-semibold">{d.bestMonths.map((x) => MONTHS[x - 1]).join(", ")}</dd></div>}
            <div><dt className="small">Recommended stay</dt><dd className="text-lg font-semibold">{d.idealDays.join(" to ")} days</dd></div>
            <div><dt className="small">Daily spend each, sharing a room (assumed)</dt><dd className="num text-lg font-semibold">{inr(s.room / 2 + s.food + s.minLocal / 2 + s.activity)} budget, {inr(m.room / 2 + m.food + m.minLocal / 2 + m.activity)} mid-range</dd></div>
            {(d.iata || d.station) && <div><dt className="small">Arrive at</dt><dd className="text-lg font-semibold">{[d.iata && `${d.iata} airport`, d.station && `${d.station.name} (${d.station.code})`].filter(Boolean).join(", ")}</dd></div>}
          </dl>
          {(d.airportNote || d.stationNote) && <p className="mt-3 text-soft">{d.airportNote} {d.stationNote}</p>}
          {!!d.gettingAround.length && <><h3 className="mt-7 text-2xl">Getting around</h3><ul className="mt-2 list-disc space-y-1 pl-5">{d.gettingAround.map((g) => <li key={g}>{g}.</li>)}</ul></>}
          {d.seasons && <><h3 className="mt-7 text-2xl">Season by season</h3><dl className="mt-2 space-y-3">{(["winter", "summer", "monsoon"] as const).map((k) => <div key={k} className={k === season ? "rounded-lg bg-[#fff4d6] px-4 py-3" : "px-4"}><dt className="font-semibold capitalize">{k}{k === season && " (now)"}</dt><dd>{d.seasons![k]}</dd></div>)}</dl></>}
        </section>
        <LivePanel slug={d.slug} name={d.name} />
      </div>
      {!!d.famous.length && <section className="wrap mb-16" aria-labelledby="famous"><h2 id="famous" className="text-4xl">{d.curated ? `${d.name} is famous for` : `${d.state} is famous for`}</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{d.famous.map((x) => <li key={x.name} className="rounded-xl border-2 border-ink bg-board px-5 py-4"><h3 className="text-xl">{x.name}</h3><p className="mt-1">{x.note}</p></li>)}</ul>
        {!!d.dishes.length && <p className="mt-4 text-lg"><b>Try the food:</b> {d.dishes.map((x) => x.name).join(", ")}. <a className="text-coach underline" href="#eat">What to eat</a></p>}</section>}
      <DestinationSections d={d} />
      <section className="wrap mt-16"><div className="on-dark coach-side flex flex-wrap items-center justify-between gap-5 rounded-2xl px-6 py-8 text-white sm:px-10"><div><h2 className="text-3xl">Ready to go to {d.name}?</h2><p className="mt-1 text-lg">Add your city and dates to get an itinerary and a budget.</p></div><div className="flex flex-wrap gap-3"><Link className="btn btn-go" href={`/plan?to=${d.slug}`}>Plan a trip</Link><Link className="btn border border-white text-white hover:bg-white/10" href={`/travel?to=${d.slug}`}>Compare travel</Link><Link className="btn border border-white text-white hover:bg-white/10" href={`/hotels?to=${d.slug}`}>Find a stay</Link></div></div></section>
    </>
  );
}
