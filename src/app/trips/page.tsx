import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Empty, Photo } from "@/components/ui";
import { budget } from "@/lib/budget";
import { day, inr, todayIST } from "@/lib/format";
import { currentUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { trip } from "@/server/schema";
export const metadata: Metadata = { title: "My trips" };
export default async function Trips() {
  const user = await currentUser(); if (!user) redirect("/login?next=/trips");
  const all = await (await getDb()).select().from(trip).where(eq(trip.userId, user.id)).orderBy(desc(trip.startDate)), today = todayIST(), done = all.filter((t) => t.endDate < today), next = all.filter((t) => t.endDate >= today).reverse();
  const list = (title: string, trips: typeof all) => !!trips.length && <section className="mt-10"><h2 className="mb-4 text-3xl">{title}</h2><ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{trips.map((t) => { const away = Math.round((+new Date(t.startDate) - +new Date(today)) / 864e5); return <li key={t.id}><Link href={`/trips/${t.id}`} className="block overflow-hidden rounded-xl border border-line hover:border-ink"><Photo image={t.plan.destination.image} alt="" className="h-40" /><div className="p-4"><h3 className="text-2xl">{t.title}</h3><p className="text-soft">{day(t.startDate)} to {day(t.endDate, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</p><p className="num mt-2 flex justify-between font-semibold"><span>{inr(budget(t.plan).total)} estimated</span>{t.endDate >= today && <span className="rounded bg-board px-2">{away > 0 ? `In ${away} day${away > 1 ? "s" : ""}` : "Now"}</span>}</p></div></Link></li>; })}</ul></section>;
  return <div className="wrap py-10"><div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-5xl">My trips</h1><Link href="/plan" className="btn btn-go">Plan a trip</Link></div>{all.length ? <>{list("Upcoming", next)}{list("Completed", done)}</> : <div className="mt-8"><Empty title="No saved trips">Build a plan and choose Save trip. Your bookings and reminders will live here with it.</Empty></div>}</div>;
}
