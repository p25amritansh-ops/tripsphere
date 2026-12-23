import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SavedTrip } from "@/components/saved-trip";
import { currentUser } from "@/server/auth";
export const metadata: Metadata = { title: "Trip" };
export default async function Page({ params }: PageProps<"/trips/[id]">) { const { id } = await params; if (!(await currentUser())) redirect(`/login?next=/trips/${encodeURIComponent(id)}`); return <SavedTrip id={id} />; }
