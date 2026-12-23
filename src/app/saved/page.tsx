import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SaveButton } from "@/components/save-button";
import { Empty } from "@/components/ui";
import { slugify } from "@/server/destinations";
import { currentUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { savedPlace } from "@/server/schema";
export const metadata: Metadata = { title: "Saved places" };
const TITLE = { destination: "Destinations", attraction: "Sights", restaurant: "Places to eat", hotel: "Stays" };
export default async function Saved() {
  const u = await currentUser(); if (!u) redirect("/login?next=/saved");
  const all = await (await getDb()).select().from(savedPlace).where(eq(savedPlace.userId, u.id)).orderBy(desc(savedPlace.createdAt));
  return <div className="wrap py-10"><h1 className="text-5xl">Saved places</h1>{all.length ? (Object.keys(TITLE) as (keyof typeof TITLE)[]).map((k) => { const mine = all.filter((p) => p.kind === k); return !!mine.length && <section key={k} className="mt-9"><h2 className="mb-2 text-3xl">{TITLE[k]}</h2><ul className="max-w-3xl divide-y divide-line">{mine.map((p) => <li key={p.key} className="flex items-center justify-between gap-4 py-3"><div><Link className="text-lg font-semibold hover:underline" href={k === "destination" ? `/destinations/${p.key.replace("dest-", "")}` : p.url ?? `/destinations/${slugify(p.destination)}`}>{p.name}</Link>{k !== "destination" && <p className="small">{p.destination}</p>}</div><SaveButton place={{ key: p.key, kind: p.kind, name: p.name, destination: p.destination, url: p.url ?? undefined }} /></li>)}</ul></section>; }) : <div className="mt-8"><Empty title="Nothing saved yet" action={<Link href="/explore" className="btn btn-go">Explore destinations</Link>}>Use Save on any destination, sight, restaurant or stay.</Empty></div>}</div>;
}
