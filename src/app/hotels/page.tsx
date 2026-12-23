import type { Metadata } from "next";
import { HotelSearch } from "@/components/search-pages";
import { getDestination } from "@/server/destinations";
export const metadata: Metadata = { title: "Find a stay" };
export default async function Page({ searchParams }: PageProps<"/hotels">) {
  const { to } = await searchParams, d = typeof to === "string" ? await getDestination(to) : null;
  return <div className="wrap py-10"><h1 className="text-5xl">Find a stay</h1><p className="mt-3 mb-7 max-w-2xl text-lg text-soft">Compare places by distance to the sights, details listed and price where we have a verified one.</p><HotelSearch to={d && { name: d.name, slug: d.slug, lat: d.lat, lon: d.lon }} /></div>;
}
