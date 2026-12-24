import type { Metadata } from "next";
import { ExploreList } from "@/components/explore-list";
import { TAGS, type Tag } from "@/lib/types";
import { destinations } from "@/server/destinations";
export const metadata: Metadata = { title: "Explore destinations" };
export default async function Explore({ searchParams }: PageProps<"/explore">) {
  const { tag } = await searchParams;
  return <div className="wrap py-10"><h1 className="text-5xl">Explore India</h1><p className="mt-3 mb-7 max-w-2xl text-lg text-soft">{destinations.length} holiday destinations across every state and union territory with a guide, plus any other Indian city through search.</p>
    <ExploreList initial={TAGS.includes(tag as Tag) ? (tag as Tag) : null} items={destinations.map((d) => ({ slug: d.slug, name: d.name, hindi: d.hindi, local: d.local, state: d.state, tagline: d.tagline, image: d.image ?? d.attractions[0]?.image, bestMonths: d.bestMonths, idealDays: d.idealDays, tags: Object.fromEntries(TAGS.map((t) => [t, d.attractions.filter((a) => a.tags.includes(t)).length])) }))} /></div>;
}
