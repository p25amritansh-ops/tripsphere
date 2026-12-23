import type { Metadata } from "next";
import { TravelSearch } from "@/components/search-pages";
import { getDestination } from "@/server/destinations";
export const metadata: Metadata = { title: "Compare travel" };
export default async function Page({ searchParams }: PageProps<"/travel">) {
  const { to } = await searchParams, d = typeof to === "string" ? await getDestination(to) : null;
  return <div className="wrap py-10"><h1 className="text-5xl">Compare travel</h1><p className="mt-3 mb-7 max-w-2xl text-lg text-soft">Train, flight and road side by side. Prices without a live source are planning estimates.</p><TravelSearch to={d && { name: d.name, slug: d.slug, lat: d.lat, lon: d.lon }} /></div>;
}
