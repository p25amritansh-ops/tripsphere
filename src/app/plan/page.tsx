import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { PlanForm, type FormDefaults } from "@/components/plan-form";
import { Board, Photo } from "@/components/ui";
import { ORIGINS } from "@/data/curated";
import { currentUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { getDestination } from "@/server/destinations";
import { profile } from "@/server/schema";
export const metadata: Metadata = { title: "Plan my trip" };
export default async function Plan({ searchParams }: PageProps<"/plan">) {
  const { to } = await searchParams, user = await currentUser();
  const [d, [p]] = await Promise.all([typeof to === "string" ? getDestination(to) : null, user ? (await getDb()).select().from(profile).where(eq(profile.userId, user.id)) : []]);
  const { homeCity, style, interests, food, pace } = p?.preferences ?? {};
  const defaults: FormDefaults = { style, interests, food, pace, days: d?.idealDays[0], origin: ORIGINS.find((o) => o.name === homeCity), destination: d && { name: d.name, slug: d.slug, lat: d.lat, lon: d.lon } };
  return (
    <div className="wrap grid gap-10 py-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div><h1 className="text-5xl">Plan my trip</h1><p className="mt-3 mb-7 max-w-xl text-lg text-soft">Fill in the basics. You can change everything afterwards.</p><PlanForm defaults={defaults} /></div>
      <aside className="hidden lg:block">{d ? <div className="sticky top-24"><Photo image={d.image ?? d.attractions[0]?.image} alt={d.name} className="h-[30rem] rounded-xl" /><div className="relative -mt-14 text-center"><Board name={d.name} hindi={d.hindi} local={d.local} /></div></div> : <div className="sticky top-24 rounded-xl bg-mist p-7"><h2 className="text-2xl">How we build it</h2><ol className="mt-4 list-decimal space-y-3 pl-5"><li>We measure the road route and estimate train, flight and road costs.</li><li>We check the forecast, or past years if your dates are far off.</li><li>Sights are grouped by distance and time of day, with travel and meals between them.</li><li>Every cost goes into a budget you can edit.</li></ol></div>}</aside>
    </div>
  );
}
